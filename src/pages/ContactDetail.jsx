import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Mail, Phone, MapPin, FileText, TrendingUp, TrendingDown, Hash, Calendar, Edit2, ArrowLeft, ChevronDown, Trash2, Send, X, Check, Undo2, Plus, RefreshCw, Heart, HandCoins } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { formatCurrency } from '@/components/utils/formatters';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip as RechartsTooltip } from 'recharts';
import ColorPicker from '@/components/common/ColorPicker';
import ChildAvatar from '@/components/children/ChildAvatar';
import { useProfile } from '@/contexts/ProfileContext';
import { getDisplayName } from '@/api/chartOfAccounts';
import CategoryDropdown from '@/components/common/CategoryDropdown';
import ContactDropdown from '@/components/common/ContactDropdown';
import { TRANSACTION_TABLE_CONFIG, getRowClassName, getHeaderCellClassName, getBodyCellClassName } from '@/components/common/TransactionTableConfig';

function formatPhoneNumber(value) {
  if (!value) return value;
  const phoneNumber = value.replace(/[^\d]/g, '');
  const phoneNumberLength = phoneNumber.length;
  if (phoneNumberLength < 4) return phoneNumber;
  if (phoneNumberLength < 7) {
    return `(${phoneNumber.slice(0, 3)}) ${phoneNumber.slice(3)}`;
  }
  return `(${phoneNumber.slice(0, 3)}) ${phoneNumber.slice(3, 6)}-${phoneNumber.slice(6, 10)}`;
}

const FAMILY_ROLE_LABELS = {
  spouse_partner: 'Spouse',
  child: 'Child',
  parent: 'Parent',
  grandparent: 'Grandparent',
  sibling: 'Sibling',
  extended_family: 'Extended Family',
  business_partner: 'Business Partner',
  other: 'Family',
};

function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function ContactDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [isEditMode, setIsEditMode] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    notes: '',
    status: 'active',
    group_name: '',
    tags: [],
    color: '#6B7280'
  });
  const [tagInput, setTagInput] = useState('');
  const [editingLineId, setEditingLineId] = useState(null);
  const [editingLine, setEditingLine] = useState(null);
  const [isSavingLine, setIsSavingLine] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [isCreatingNewGroup, setIsCreatingNewGroup] = useState(false);
  const queryClient = useQueryClient();
  const { activeProfile } = useProfile();

  const PAGE_SIZE = 10;

  const { data: contact, isLoading: contactLoading, error: contactError } = useQuery({
    queryKey: ['contact', id, activeProfile?.id],
    queryFn: () => firstsavvy.entities.Contact.get(id),
    enabled: !!id && !!activeProfile
  });

  const { data: allContacts = [] } = useQuery({
    queryKey: ['contacts', activeProfile?.id],
    queryFn: () => firstsavvy.entities.Contact.list('name'),
    enabled: !!activeProfile
  });

  const { data: linkedUserData } = useQuery({
    queryKey: ['linked-user-data', contact?.linked_user_id],
    queryFn: async () => {
      if (!contact?.linked_user_id) return null;
      const { data, error } = await firstsavvy.supabase
        .from('user_settings')
        .select('full_name, email, phone, avatar_url')
        .eq('id', contact.linked_user_id)
        .maybeSingle();
      if (error) throw error;
      return data || null;
    },
    enabled: !!contact?.linked_user_id
  });

  const { data: childProfile } = useQuery({
    queryKey: ['child-profile-by-user', contact?.linked_user_id],
    queryFn: async () => {
      if (!contact?.linked_user_id || contact?.family_role !== 'child') return null;
      const { data, error } = await firstsavvy.supabase
        .from('child_profiles')
        .select('*')
        .eq('user_id', contact.linked_user_id)
        .eq('is_active', true)
        .maybeSingle();
      if (error) throw error;
      return data || null;
    },
    enabled: !!contact?.linked_user_id && contact?.family_role === 'child'
  });

  const linkedAvatar = linkedUserData?.avatar_url || null;
  // For linked contacts, user_settings fields are source of truth
  const displayEmail = contact?.linked_user_id ? (linkedUserData?.email ?? contact.email) : contact?.email;
  const displayPhone = contact?.linked_user_id ? (linkedUserData?.phone ?? contact.phone) : contact?.phone;
  // For linked contacts: contact.name is the personal nickname/override; linkedUserData.full_name is their legal name
  const legalName = contact?.linked_user_id ? linkedUserData?.full_name : null;
  const displayName = contact?.name;

  const existingGroups = useMemo(() => {
    const groups = new Set();
    allContacts.forEach(contact => {
      if (contact.group_name) {
        groups.add(contact.group_name);
      }
    });
    return Array.from(groups).sort();
  }, [allContacts]);

  const { data: rawTransactionsData, isLoading: transactionsLoading } = useQuery({
    queryKey: ['transactions', 'contact', id, activeProfile?.id, currentPage],
    queryFn: async () => {
      if (!id || !activeProfile) return { transactions: [], totalCount: 0 };

      const offset = currentPage * PAGE_SIZE;

      const countQuery = firstsavvy.supabase
        .from('transactions')
        .select('*', { count: 'exact', head: true })
        .eq('contact_id', id)
        .eq('status', 'posted')
        .eq('profile_id', activeProfile.id);

      const dataQuery = firstsavvy.supabase
        .from('transactions')
        .select(`
          *,
          bank_account:bank_account_id(id, display_name, account_type, account_detail),
          category_account:category_account_id(id, display_name, account_type, account_detail)
        `)
        .eq('contact_id', id)
        .eq('status', 'posted')
        .eq('profile_id', activeProfile.id)
        .order('date', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);

      const [countResult, dataResult] = await Promise.all([countQuery, dataQuery]);

      if (countResult.error) throw countResult.error;
      if (dataResult.error) throw dataResult.error;

      return {
        transactions: dataResult.data || [],
        totalCount: countResult.count || 0
      };
    },
    enabled: !!id && !!activeProfile,
    placeholderData: keepPreviousData
  });

  const transactions = rawTransactionsData?.transactions || [];
  const totalTransactions = rawTransactionsData?.totalCount || 0;

  const moneyOwedBalance = useMemo(() => {
    const arTransactions = transactions.filter(
      t => t.category_account?.account_number === 1850
    );
    if (arTransactions.length === 0) return null;
    const owedToYou = arTransactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);
    const youOwed = arTransactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);
    const net = owedToYou - youOwed;
    return { net, owedToYou, youOwed };
  }, [transactions]);
  const totalPages = Math.ceil(totalTransactions / PAGE_SIZE);
  const hasNextPage = currentPage < totalPages - 1;
  const hasPreviousPage = currentPage > 0;

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => firstsavvy.entities.Contact.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contact', id] });
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      setIsEditMode(false);
      toast.success('Contact updated successfully');
    },
    onError: (error) => {
      toast.error(`Failed to update contact: ${error.message}`);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => firstsavvy.entities.Contact.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      toast.success('Contact deleted');
      navigate('/contacts');
    }
  });


  useEffect(() => {
    if (contact) {
      setFormData({
        name: contact.name || '',
        email: contact.email || '',
        phone: contact.phone || '',
        address: contact.address || '',
        notes: contact.notes || '',
        status: contact.status || 'active',
        group_name: contact.group_name || '',
        tags: contact.tags || [],
        color: contact.color || '#6B7280'
      });
    }
  }, [contact]);

  const analytics = useMemo(() => {
    if (!transactions || transactions.length === 0) {
      return {
        moneyOut: 0,
        moneyIn: 0,
        netBalance: 0,
        transactionCount: 0,
        firstTransaction: null,
        lastTransaction: null,
        categoryBreakdown: [],
        averageTransaction: 0,
        largestTransaction: null,
        monthlyPattern: []
      };
    }

    const moneyOut = transactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);

    const moneyIn = transactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);

    const sortedByDate = [...transactions].sort((a, b) =>
      new Date(a.date) - new Date(b.date)
    );

    // Category breakdown (top 5)
    const categoryMap = new Map();
    transactions.forEach(t => {
      if (t.category_account?.display_name) {
        const current = categoryMap.get(t.category_account.display_name) || 0;
        categoryMap.set(t.category_account.display_name, current + Math.abs(t.amount || 0));
      }
    });
    const categoryBreakdown = Array.from(categoryMap.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    // Average transaction
    const totalAmount = transactions.reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);
    const averageTransaction = transactions.length > 0 ? totalAmount / transactions.length : 0;

    // Largest transaction
    const largestTransaction = transactions.reduce((max, t) => {
      const amount = Math.abs(t.amount || 0);
      return amount > (max?.amount || 0) ? { amount, date: t.date, description: t.description } : max;
    }, null);

    // Monthly pattern (last 6 months)
    const monthlyMap = new Map();
    transactions.forEach(t => {
      const month = format(new Date(t.date), 'MMM yyyy');
      const current = monthlyMap.get(month) || 0;
      monthlyMap.set(month, current + Math.abs(t.amount || 0));
    });
    const monthlyPattern = Array.from(monthlyMap.entries())
      .map(([month, amount]) => ({ month, amount }))
      .slice(-6);

    return {
      moneyOut,
      moneyIn,
      netBalance: moneyIn - moneyOut,
      transactionCount: transactions.length,
      firstTransaction: sortedByDate[0]?.date,
      lastTransaction: sortedByDate[sortedByDate.length - 1]?.date,
      categoryBreakdown,
      averageTransaction,
      largestTransaction,
      monthlyPattern
    };
  }, [transactions]);

  const handleSave = () => {
    if (!formData.name.trim()) {
      toast.error('Name is required');
      return;
    }

    const phoneDigits = formData.phone ? formData.phone.replace(/[^\d]/g, '') : '';
    if (formData.phone && phoneDigits.length > 0 && phoneDigits.length < 10) {
      toast.error('Phone number must include area code (10 digits)');
      return;
    }

    const isLinked = !!contact.linked_user_id;
    const data = {
      name: formData.name.trim(),
      // Don't overwrite email/phone for linked contacts — user_settings is source of truth
      ...(isLinked ? {} : {
        email: formData.email.trim() || undefined,
        phone: formData.phone || undefined,
      }),
      address: formData.address.trim() || undefined,
      notes: formData.notes.trim() || undefined,
      status: formData.status,
      group_name: formData.group_name.trim() || null,
      tags: formData.tags.length > 0 ? formData.tags : undefined
    };

    updateMutation.mutate({ id: contact.id, data });
  };

  const handleCancel = () => {
    setIsEditMode(false);
    setTagInput('');
    setIsCreatingNewGroup(false);
    if (contact) {
      setFormData({
        name: contact.name || '',
        email: contact.email || '',
        phone: contact.phone || '',
        address: contact.address || '',
        notes: contact.notes || '',
        status: contact.status || 'active',
        group_name: contact.group_name || '',
        tags: contact.tags || [],
        color: contact.color || '#6B7280'
      });
    }
  };

  const handleDelete = () => {
    if (confirm('Are you sure you want to delete this contact?')) {
      deleteMutation.mutate(contact.id);
    }
  };

  const goToNextPage = () => {
    if (hasNextPage) {
      setCurrentPage(prev => prev + 1);
    }
  };

  const goToPreviousPage = () => {
    if (hasPreviousPage) {
      setCurrentPage(prev => prev - 1);
    }
  };

  const handlePhoneChange = (value) => {
    const formatted = formatPhoneNumber(value);
    setFormData(prev => ({ ...prev, phone: formatted }));
  };

  const handleEditTransaction = (transaction, e) => {
    e.stopPropagation();
    setEditingLineId(transaction.id);
    setEditingLine({
      description: transaction.description || '',
      account_id: transaction.category_account_id || null,
      contact_id: transaction.contact_id || null
    });
  };

  const handleSaveLine = async (transactionId) => {
    if (!editingLine.description.trim()) {
      toast.error('Description is required');
      return;
    }

    const transaction = transactions.find(t => t.id === transactionId);
    if (!transaction) {
      toast.error('Transaction not found');
      return;
    }

    setIsSavingLine(true);
    try {
      await firstsavvy.entities.Transaction.update(transactionId, {
        description: editingLine.description.trim(),
        category_account_id: editingLine.account_id,
        contact_id: editingLine.contact_id
      });

      queryClient.invalidateQueries({ queryKey: ['transactions', 'contact', id] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['budget-analytics'] });
      setEditingLineId(null);
      setEditingLine(null);
      toast.success('Transaction updated successfully');
    } catch (error) {
      toast.error(`Failed to update transaction: ${error.message}`);
    } finally {
      setIsSavingLine(false);
    }
  };

  const handleCancelLine = () => {
    setEditingLineId(null);
    setEditingLine(null);
  };

  const [sendingInvite, setSendingInvite] = useState(false);

  const handleSendInvite = async () => {
    if (!contact) return;
    if (!contact.email && !contact.phone) {
      toast.error('Add an email or phone number to this contact before sending an invite');
      return;
    }
    setSendingInvite(true);
    try {
      const { data: { user } } = await firstsavvy.supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: existing } = await firstsavvy.supabase
        .from('contact_invitations')
        .select('id')
        .eq('contact_id', contact.id)
        .eq('invited_by_user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const payload = {
        contact_id: contact.id,
        invited_by_user_id: user.id,
        invited_email: contact.email || null,
        invited_phone: contact.phone || null,
        status: 'pending',
        intended_relationship_type: contact.family_role || 'other',
      };

      if (existing?.id) {
        const { error } = await firstsavvy.supabase
          .from('contact_invitations')
          .update(payload)
          .eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await firstsavvy.supabase
          .from('contact_invitations')
          .insert(payload);
        if (error) throw error;
      }

      await firstsavvy.supabase
        .from('contacts')
        .update({ merge_status: 'invite_sent' })
        .eq('id', contact.id);

      queryClient.invalidateQueries({ queryKey: ['contact', id] });
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      toast.success('Invitation sent');
    } catch (err) {
      toast.error(err.message || 'Failed to send invitation');
    } finally {
      setSendingInvite(false);
    }
  };

  const handleUndoTransaction = async (transactionId, e) => {
    e.stopPropagation();

    if (!confirm('Are you sure you want to undo this transaction? This will move it back to unposted status.')) {
      return;
    }

    try {
      await firstsavvy.rpc('undo_posted_transaction', { p_transaction_id: transactionId });

      queryClient.invalidateQueries({ queryKey: ['transactions', 'contact', id] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['budget-analytics'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      toast.success('Transaction undone successfully');
    } catch (error) {
      toast.error(`Failed to undo transaction: ${error.message}`);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (editingLineId && !e.target.closest('tr')) {
        handleCancelLine();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [editingLineId]);

  if (contactLoading) {
    return (
      <div className="min-h-screen bg-slate-50 p-8">
        <div className="mx-auto">
          <div className="text-center text-slate-500">Loading contact...</div>
        </div>
      </div>
    );
  }

  if (contactError || !contact) {
    return (
      <div className="min-h-screen bg-slate-50 p-8">
        <div className="mx-auto">
          <div className="text-center space-y-4">
            <div className="text-red-600">Failed to load contact</div>
            {contactError && <div className="text-sm text-slate-500">{contactError.message}</div>}
            <Button onClick={() => navigate('/contacts')} variant="outline">
              Back to Contacts
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-6 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/contacts')}
            className="gap-2 hover:bg-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
          <div className="flex items-center gap-2">
            {!isEditMode ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditMode(true)}
                  className="gap-2"
                >
                  <Edit2 className="w-4 h-4" />
                  Edit
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1">
                      <span>More</span>
                      <ChevronDown className="w-3 h-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={handleDelete} className="text-red-600">
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete Contact
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCancel}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSave}
                  className="bg-primary hover:bg-primary/90"
                  disabled={updateMutation.isPending}
                >
                  {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
                </Button>
              </>
            )}
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 flex">
            <Card className="shadow-sm flex-1">
            <CardContent className="p-6">
                <div className="flex items-start gap-6 mb-6">
                  {childProfile ? (
                    <ChildAvatar child={childProfile} size="lg" />
                  ) : (
                    <Avatar className="w-20 h-20" style={contact.linked_user_id ? undefined : (contact.color ? { backgroundColor: contact.color } : undefined)}>
                      {linkedAvatar && (
                        <AvatarImage src={linkedAvatar} alt={legalName || contact.name} className="object-cover" />
                      )}
                      <AvatarFallback
                        className={`text-xl font-semibold ${contact.linked_user_id ? 'bg-blue-100 text-blue-700' : ''}`}
                        style={contact.linked_user_id ? undefined : (contact.color ? { color: '#fff' } : undefined)}
                      >
                        {getInitials(legalName || contact.name)}
                      </AvatarFallback>
                    </Avatar>
                  )}
                  <div className="flex-1">
                    {isEditMode ? (
                      <div className="space-y-4">
                        <div>
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <Label htmlFor="name" className="text-sm font-medium">{contact.linked_user_id ? 'Nickname / Display Name' : 'Name'} *</Label>
                          </div>
                          <Input
                            id="name"
                            value={formData.name}
                            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                            placeholder={legalName || 'Contact name'}
                            className="mt-0"
                          />
                          {legalName && (
                            <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                              <RefreshCw className="w-2.5 h-2.5 text-teal-500" />
                              Legal name from their account: <span className="font-medium text-slate-500">{legalName}</span>
                            </p>
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <Label htmlFor="email" className="text-sm font-medium">Email</Label>
                            {contact.linked_user_id && <span className="inline-flex items-center gap-1 text-[10px] text-teal-600"><RefreshCw className="w-2.5 h-2.5" />synced</span>}
                          </div>
                          <Input
                            id="email"
                            type="email"
                            value={contact.linked_user_id ? (linkedUserData?.email ?? formData.email) : formData.email}
                            onChange={(e) => !contact.linked_user_id && setFormData(prev => ({ ...prev, email: e.target.value }))}
                            placeholder="contact@example.com"
                            readOnly={!!contact.linked_user_id}
                            className={`mt-0 ${contact.linked_user_id ? 'bg-slate-50 text-slate-500 cursor-not-allowed' : ''}`}
                          />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <Label htmlFor="phone" className="text-sm font-medium">Phone</Label>
                            {contact.linked_user_id && <span className="inline-flex items-center gap-1 text-[10px] text-teal-600"><RefreshCw className="w-2.5 h-2.5" />synced</span>}
                          </div>
                          <Input
                            id="phone"
                            type="tel"
                            value={contact.linked_user_id ? (linkedUserData?.phone ?? formData.phone) : formData.phone}
                            onChange={(e) => !contact.linked_user_id && handlePhoneChange(e.target.value)}
                            placeholder="(555) 123-4567"
                            maxLength={14}
                            readOnly={!!contact.linked_user_id}
                            className={`mt-0 ${contact.linked_user_id ? 'bg-slate-50 text-slate-500 cursor-not-allowed' : ''}`}
                          />
                        </div>
                        <div>
                          <Label htmlFor="address" className="text-sm font-medium">Address</Label>
                          <Textarea
                            id="address"
                            value={formData.address}
                            onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                            placeholder="Street address, city, state, zip"
                            rows={2}
                            className="mt-1.5"
                          />
                        </div>
                        <div>
                          <Label htmlFor="notes" className="text-sm font-medium">Notes</Label>
                          <Textarea
                            id="notes"
                            value={formData.notes}
                            onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                            placeholder="Additional notes"
                            rows={3}
                            className="mt-1.5"
                          />
                        </div>
                        <div>
                          <Label htmlFor="group_name" className="text-sm font-medium">Group</Label>
                          {!isCreatingNewGroup ? (
                            <div className="flex gap-2 mt-1.5">
                              <Select
                                value={formData.group_name || '__none__'}
                                onValueChange={(value) => {
                                  if (value === '__new__') {
                                    setIsCreatingNewGroup(true);
                                    setFormData(prev => ({ ...prev, group_name: '' }));
                                  } else if (value === '__none__') {
                                    setFormData(prev => ({ ...prev, group_name: '' }));
                                  } else {
                                    setFormData(prev => ({ ...prev, group_name: value }));
                                  }
                                }}
                              >
                                <SelectTrigger className="flex-1">
                                  <SelectValue>
                                    {formData.group_name || 'General Contact'}
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {existingGroups.length === 0 ? (
                                    <SelectItem value="__new__">
                                      <span className="flex items-center">
                                        <Plus className="w-3 h-3 mr-2" />
                                        Create new group
                                      </span>
                                    </SelectItem>
                                  ) : (
                                    <>
                                      <SelectItem value="__none__">General Contact</SelectItem>
                                      {existingGroups.map(group => (
                                        <SelectItem key={group} value={group}>
                                          {group}
                                        </SelectItem>
                                      ))}
                                      <SelectItem value="__new__">
                                        <span className="flex items-center">
                                          <Plus className="w-3 h-3 mr-2" />
                                          Create new group
                                        </span>
                                      </SelectItem>
                                    </>
                                  )}
                                </SelectContent>
                              </Select>
                            </div>
                          ) : (
                            <div className="flex gap-2 mt-1.5">
                              <Input
                                id="group_name"
                                value={formData.group_name}
                                onChange={(e) => setFormData(prev => ({ ...prev, group_name: e.target.value }))}
                                placeholder="Enter new group name..."
                                autoFocus
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setIsCreatingNewGroup(false);
                                  if (!formData.group_name) {
                                    setFormData(prev => ({ ...prev, group_name: '' }));
                                  }
                                }}
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                        <div>
                          <Label htmlFor="tags" className="text-sm font-medium">Tags</Label>
                          <div className="space-y-2 mt-1.5">
                            <div className="flex gap-2">
                              <Input
                                id="tags"
                                value={tagInput}
                                onChange={(e) => setTagInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
                                      setFormData(prev => ({ ...prev, tags: [...prev.tags, tagInput.trim()] }));
                                      setTagInput('');
                                    }
                                  }
                                }}
                                placeholder="Add tags (press Enter)"
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
                                    setFormData(prev => ({ ...prev, tags: [...prev.tags, tagInput.trim()] }));
                                    setTagInput('');
                                  }
                                }}
                              >
                                <Plus className="w-4 h-4" />
                              </Button>
                            </div>
                            {formData.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {formData.tags.map((tag, idx) => (
                                  <Badge key={idx} variant="secondary" className="pl-2 pr-1">
                                    {tag}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFormData(prev => ({
                                          ...prev,
                                          tags: prev.tags.filter((_, i) => i !== idx)
                                        }));
                                      }}
                                      className="ml-1 hover:bg-slate-300 rounded-full p-0.5"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div>
                          <h2 className="text-2xl font-bold text-slate-900 mb-0.5">{contact.name}</h2>
                          {legalName && legalName !== contact.name && (
                            <div className="flex items-center gap-1.5 mb-1">
                              <span className="text-xs text-slate-400">Legal name:</span>
                              <span className="text-xs text-slate-500 font-medium">{legalName}</span>
                              <RefreshCw className="w-2.5 h-2.5 text-teal-500" title="Synced from their account" />
                            </div>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5">
                            {contact.linked_user_id && contact.family_role && FAMILY_ROLE_LABELS[contact.family_role] && (
                              <Badge className="bg-rose-50 text-rose-600 font-normal inline-flex items-center gap-1">
                                <Heart className="w-3 h-3" />
                                {FAMILY_ROLE_LABELS[contact.family_role]}
                              </Badge>
                            )}
                            {contact.status && (
                              <Badge
                                className={
                                  contact.status.toLowerCase() === 'active'
                                    ? 'bg-soft-green/30 text-forest-green font-normal'
                                    : 'bg-gray-100 text-gray-800 font-normal'
                                }
                              >
                                {contact.status}
                              </Badge>
                            )}
                            {contact.group_name && (
                              <Badge
                                variant="outline"
                                className="font-medium"
                                style={{ backgroundColor: contact.color ? `${contact.color}20` : undefined, borderColor: contact.color }}
                              >
                                {contact.group_name}
                              </Badge>
                            )}
                            {(contact.tags && contact.tags.length > 0) && (
                              <>
                              {contact.tags && contact.tags.map((tag, idx) => (
                                <Badge
                                  key={idx}
                                  variant="secondary"
                                  style={{ backgroundColor: contact.color ? `${contact.color}20` : undefined }}
                                >
                                  {tag}
                                </Badge>
                              ))}
                              </>
                            )}
                          </div>
                        </div>

                        <div className="space-y-3">
                          {displayEmail && (
                            <div className="flex items-center gap-3 text-sm">
                              <Mail className="w-4 h-4 text-slate-400" />
                              <span className="text-slate-700">{displayEmail}</span>
                              {contact.linked_user_id && <RefreshCw className="w-3 h-3 text-teal-500" title="Synced from their account" />}
                            </div>
                          )}
                          {displayPhone && (
                            <div className="flex items-center gap-3 text-sm">
                              <Phone className="w-4 h-4 text-slate-400" />
                              <span className="text-slate-700">{displayPhone}</span>
                              {contact.linked_user_id && <RefreshCw className="w-3 h-3 text-teal-500" title="Synced from their account" />}
                            </div>
                          )}
                          {contact.address && (
                            <div className="flex items-center gap-3 text-sm">
                              <MapPin className="w-4 h-4 text-slate-400" />
                              <span className="text-slate-700">{contact.address}</span>
                            </div>
                          )}
                          {contact.notes && (
                            <div className="flex items-start gap-3 text-sm pt-2">
                              <FileText className="w-4 h-4 text-slate-400 mt-0.5" />
                              <span className="text-slate-700 whitespace-pre-wrap">{contact.notes}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-col gap-6">
            <Card className="shadow-sm">
              <CardHeader className="border-b py-3 px-4">
                <CardTitle className="text-sm font-semibold">Quick Stats</CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                {analytics.transactionCount > 0 ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Hash className="w-3.5 h-3.5" />
                        <p className="text-xs font-medium">Total</p>
                      </div>
                      <p className="text-base font-bold text-slate-900">{analytics.transactionCount}</p>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <TrendingUp className="w-3.5 h-3.5" />
                        <p className="text-xs font-medium">Average</p>
                      </div>
                      <p className="text-base font-bold text-slate-900">{formatCurrency(analytics.averageTransaction)}</p>
                    </div>

                    {analytics.largestTransaction && (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <TrendingUp className="w-3.5 h-3.5" />
                          <p className="text-xs font-medium">Largest</p>
                        </div>
                        <div className="text-right">
                          <p className="text-base font-bold text-slate-900">{formatCurrency(analytics.largestTransaction.amount)}</p>
                          <p className="text-xs text-slate-500">
                            {format(new Date(analytics.largestTransaction.date), 'MMM d, yyyy')}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-4 text-center">
                    <p className="text-sm text-slate-500">No transaction data</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader className="border-b py-3 px-4">
                <CardTitle className="text-sm font-semibold">Platform Connection</CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-3">
                  {contact.linked_user_id ? (
                    <div className="space-y-2">
                      <Badge className="bg-teal-50 text-teal-700 border border-teal-200 font-normal">
                        On platform
                      </Badge>
                      <p className="text-xs text-slate-500">
                        This contact has their own account. They manage their own profile and data independently.
                      </p>
                    </div>
                  ) : contact.connection_status === 'invited' || contact.merge_status === 'invite_sent' ? (
                    <div className="space-y-2">
                      <Badge className="bg-amber-50 text-amber-700 border border-amber-200 font-normal">
                        Invite pending
                      </Badge>
                      <p className="text-xs text-slate-500">
                        An invitation was sent. Once they sign up, they will appear as a platform user.
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleSendInvite}
                        disabled={sendingInvite}
                        className="w-full gap-2 text-xs py-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {sendingInvite ? 'Sending...' : 'Resend invitation'}
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Badge variant="outline" className="font-normal text-slate-500">
                        Not on platform
                      </Badge>
                      <p className="text-xs text-slate-500">
                        This contact is not a platform user yet. You can invite them to join.
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleSendInvite}
                        disabled={sendingInvite}
                        className="w-full gap-2 text-xs py-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {sendingInvite ? 'Sending...' : 'Send invitation'}
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {moneyOwedBalance && moneyOwedBalance.net !== 0 && (
          <div className={`mt-6 rounded-xl border p-4 flex items-center gap-3 ${
            moneyOwedBalance.net > 0
              ? 'bg-green-50 border-green-200'
              : 'bg-orange-50 border-orange-200'
          }`}>
            <HandCoins className={`w-5 h-5 flex-shrink-0 ${
              moneyOwedBalance.net > 0 ? 'text-green-600' : 'text-orange-600'
            }`} />
            <div>
              <p className={`text-sm font-semibold ${
                moneyOwedBalance.net > 0 ? 'text-green-800' : 'text-orange-800'
              }`}>
                {moneyOwedBalance.net > 0
                  ? `${contact.name} owes you ${formatCurrency(moneyOwedBalance.net)}`
                  : `You owe ${contact.name} ${formatCurrency(Math.abs(moneyOwedBalance.net))}`
                }
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {moneyOwedBalance.net > 0
                  ? `Based on ${formatCurrency(moneyOwedBalance.owedToYou)} lent and ${formatCurrency(moneyOwedBalance.youOwed)} repaid`
                  : `Based on ${formatCurrency(moneyOwedBalance.youOwed)} borrowed and ${formatCurrency(moneyOwedBalance.owedToYou)} repaid`
                }
              </p>
            </div>
          </div>
        )}
        {moneyOwedBalance && moneyOwedBalance.net === 0 && (moneyOwedBalance.owedToYou > 0 || moneyOwedBalance.youOwed > 0) && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center gap-3">
            <HandCoins className="w-5 h-5 flex-shrink-0 text-slate-400" />
            <p className="text-sm font-medium text-slate-600">
              You're all settled up with {contact.name}
            </p>
          </div>
        )}

        <div className="mt-6">
          <Card className="shadow-sm">
            <CardHeader className="border-b">
              <CardTitle className="text-lg font-semibold">Transaction History</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {transactionsLoading ? (
                <div className="p-8 text-center text-slate-500 text-sm">Loading transactions...</div>
              ) : transactions.length === 0 ? (
                <div className="p-12 text-center">
                  <p className="text-slate-600 font-medium mb-1">No transactions yet</p>
                  <p className="text-sm text-slate-500">Transactions with this contact will appear here</p>
                </div>
              ) : (
                <div className="rounded-md border overflow-x-auto">
                  <Table style={{ tableLayout: 'fixed', width: '100%' }}>
                    <TableHeader>
                      <TableRow className={TRANSACTION_TABLE_CONFIG.header.rowClass}>
                        {TRANSACTION_TABLE_CONFIG.columns.map((col) => (
                          <TableHead key={col.id} className={getHeaderCellClassName(col)}>
                            {col.label}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactions.map((transaction, index) => {
                        const isExpense = transaction.type === 'expense';
                        const isIncome = transaction.type === 'income';
                        const amount = Math.abs(transaction.amount || 0);
                        const isEditing = editingLineId === transaction.id;
                        const categoryAccount = transaction.category_account;
                        const bankAccount = transaction.bank_account;

                        return (
                          <TableRow key={transaction.id} className={getRowClassName(index)}>
                            <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[0])}>
                              {format(new Date(transaction.date), 'MM/dd/yy')}
                            </TableCell>
                            <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[1])}>
                              {bankAccount ? getDisplayName(bankAccount) : '\u2014'}
                            </TableCell>
                            <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[2])}>
                              {isEditing && editingLine ? (
                                <input
                                  type="text"
                                  value={editingLine.description}
                                  onChange={(e) => setEditingLine(prev => ({ ...prev, description: e.target.value }))}
                                  className={TRANSACTION_TABLE_CONFIG.editField.inputClass}
                                  onClick={(e) => e.stopPropagation()}
                                  autoFocus
                                />
                              ) : (
                                <button
                                  onClick={(e) => handleEditTransaction(transaction, e)}
                                  className={TRANSACTION_TABLE_CONFIG.editField.buttonClass}
                                >
                                  {transaction.description}
                                </button>
                              )}
                            </TableCell>
                            <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[3])}>
                              {isEditing && editingLine ? (
                                <ContactDropdown
                                  value={editingLine.contact_id}
                                  onValueChange={(value) => setEditingLine(prev => ({ ...prev, contact_id: value }))}
                                  triggerClassName={TRANSACTION_TABLE_CONFIG.editField.dropdownClass}
                                />
                              ) : (
                                <button
                                  onClick={(e) => handleEditTransaction(transaction, e)}
                                  className={TRANSACTION_TABLE_CONFIG.editField.buttonClass}
                                >
                                  {contact?.name || '\u2014'}
                                </button>
                              )}
                            </TableCell>
                            <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[4])}>
                              {isEditing && editingLine ? (
                                <CategoryDropdown
                                  value={editingLine.account_id}
                                  onValueChange={(value) => setEditingLine(prev => ({ ...prev, account_id: value }))}
                                  triggerClassName={TRANSACTION_TABLE_CONFIG.editField.dropdownClass}
                                  transactionType={transaction.type}
                                />
                              ) : (
                                <button
                                  onClick={(e) => handleEditTransaction(transaction, e)}
                                  className={TRANSACTION_TABLE_CONFIG.editField.buttonClass}
                                >
                                  {categoryAccount ? getDisplayName(categoryAccount) : '\u2014'}
                                </button>
                              )}
                            </TableCell>
                            <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[5])}>
                              <span className={isExpense ? 'text-red-600' : isIncome ? 'text-green-600' : ''}>
                                {formatCurrency(isExpense ? -amount : amount)}
                              </span>
                            </TableCell>
                            <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[6])}>
                              {isEditing ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleCancelLine();
                                    }}
                                    className={TRANSACTION_TABLE_CONFIG.actionButtons.cancelClass}
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSaveLine(transaction.id);
                                    }}
                                    disabled={isSavingLine}
                                    className={TRANSACTION_TABLE_CONFIG.actionButtons.saveClass}
                                  >
                                    <Check className="w-4 h-4" />
                                  </button>
                                </div>
                              ) : (
                                <Button
                                  variant="link"
                                  size="sm"
                                  onClick={(e) => handleUndoTransaction(transaction.id, e)}
                                  className={TRANSACTION_TABLE_CONFIG.actionButtons.undoClass}
                                >
                                  Undo
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                  {totalPages > 1 && (
                    <div className="flex justify-between items-center p-4 border-t">
                      <div className="text-xs text-slate-500">
                        Showing {currentPage * PAGE_SIZE + 1}-{Math.min((currentPage + 1) * PAGE_SIZE, totalTransactions)} of {totalTransactions} transactions
                      </div>
                      <div className="flex items-center gap-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={goToPreviousPage}
                          disabled={!hasPreviousPage || transactionsLoading}
                          className="h-7 text-xs"
                        >
                          Previous
                        </Button>
                        <span className="text-xs text-slate-600">Page {currentPage + 1} of {totalPages}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={goToNextPage}
                          disabled={!hasNextPage || transactionsLoading}
                          className="h-7 text-xs"
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
