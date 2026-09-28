import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Search, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Check, X, Link2, Clock, Bell, UserPlus, SlidersHorizontal, Heart, Home, Star, HandCoins } from 'lucide-react';
import AddContactSheet from '@/components/contacts/AddContactSheet';
import { useProfile } from '@/contexts/ProfileContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/api/supabaseClient';
import { toast } from "sonner";
import { useIsMobile } from '@/hooks/use-mobile';

const ROWS_PER_PAGE = 10;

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

function ContactRow({ contact, onContactClick, isCurrentUser, moneyOwedBalance }) {
  const initials = (contact.name || '?')
    .split(' ')
    .map(w => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div
      className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 last:border-0 cursor-pointer active:bg-slate-50 hover:bg-slate-50 transition-colors"
      onClick={() => onContactClick(contact.id)}
    >
      <div className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center shrink-0">
        <span className="text-xs font-semibold text-slate-600">{initials}</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="text-sm font-medium text-slate-900 truncate">{contact.name}</p>
          {isCurrentUser && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700 border border-blue-200">
              You
            </span>
          )}
        </div>
        {(contact.email || contact.phone) && (
          <p className="text-xs text-slate-500 truncate">{contact.email || contact.phone}</p>
        )}
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {contact.family_role && FAMILY_ROLE_LABELS[contact.family_role] && !isCurrentUser && (
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-rose-50 text-rose-600 border border-rose-200">
            <Heart className="w-2.5 h-2.5" />
            {FAMILY_ROLE_LABELS[contact.family_role]}
          </span>
        )}
        {contact.linked_user_id && !contact.family_role && (
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-teal-50 text-teal-700 border border-teal-200">
            <Link2 className="w-2.5 h-2.5" />
            Platform
          </span>
        )}
        {!contact.linked_user_id && contact.merge_status === 'invite_sent' && (
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-2.5 h-2.5" />
            Invited
          </span>
        )}
        {moneyOwedBalance && moneyOwedBalance !== 0 && (
          <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${
            moneyOwedBalance > 0
              ? 'bg-green-50 text-green-700 border-green-200'
              : 'bg-orange-50 text-orange-700 border-orange-200'
          }`}>
            <HandCoins className="w-2.5 h-2.5" />
            {moneyOwedBalance > 0 ? `owes you` : `you owe`}
          </span>
        )}
        <ChevronRight className="w-4 h-4 text-slate-300" />
      </div>
    </div>
  );
}

function ContactsTable({ contacts, isLoading, onContactClick, currentPage, setCurrentPage, groupName, isMobile, currentUserId, moneyOwedBalances }) {
  const totalPages = Math.ceil(contacts.length / ROWS_PER_PAGE);
  const startIndex = (currentPage - 1) * ROWS_PER_PAGE;
  const endIndex = startIndex + ROWS_PER_PAGE;
  const paginatedContacts = contacts.slice(startIndex, endIndex);

  if (isMobile) {
    return (
      <>
        <div className="-mx-4 -mb-4">
          {isLoading ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">Loading...</p>
          ) : contacts.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">
              {groupName ? `No contacts in ${groupName}` : 'No contacts found'}
            </p>
          ) : (
            paginatedContacts.map(contact => (
              <ContactRow key={contact.id} contact={contact} onContactClick={onContactClick} isCurrentUser={contact.linked_user_id === currentUserId} moneyOwedBalance={moneyOwedBalances?.[contact.id]} />
            ))
          )}
        </div>

        {!isLoading && contacts.length > 0 && totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 -mx-4 px-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="h-9 px-3"
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Prev
            </Button>
            <span className="text-xs text-slate-500">{currentPage} / {totalPages}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="h-9 px-3"
            >
              Next
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow className="h-7">
              <TableHead className="h-7 w-[300px]">Name</TableHead>
              <TableHead className="h-7 w-[250px]">Email</TableHead>
              <TableHead className="h-7 w-[200px]">Phone</TableHead>
              <TableHead className="h-7 w-[150px]">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow className="h-8">
                <TableCell colSpan={4} className="text-center text-slate-500 h-8 py-1">
                  Loading...
                </TableCell>
              </TableRow>
            ) : contacts.length === 0 ? (
              <TableRow className="h-8">
                <TableCell colSpan={4} className="text-center text-slate-500 h-8 py-1">
                  {groupName ? `No contacts in ${groupName}` : 'No contacts found'}
                </TableCell>
              </TableRow>
            ) : (
              paginatedContacts.map((contact) => (
                <TableRow
                  key={contact.id}
                  className={`h-8 cursor-pointer hover:bg-slate-50 ${contact.linked_user_id === currentUserId ? 'bg-blue-50/40' : ''}`}
                  onClick={() => onContactClick(contact.id)}
                >
                  <TableCell className="font-medium py-1 w-[300px]">
                    <span className="flex items-center gap-2">
                      {contact.name}
                      {contact.linked_user_id === currentUserId && (
                        <span className="inline-flex items-center px-1.5 py-0 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700 border border-blue-200">
                          You
                        </span>
                      )}
                      {contact.family_role && FAMILY_ROLE_LABELS[contact.family_role] && contact.linked_user_id !== currentUserId && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[10px] font-medium bg-rose-50 text-rose-600 border border-rose-200">
                          <Heart className="w-2.5 h-2.5" />
                          {FAMILY_ROLE_LABELS[contact.family_role]}
                        </span>
                      )}
                      {contact.linked_user_id && !contact.family_role && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[10px] font-medium bg-teal-50 text-teal-700 border border-teal-200">
                          <Link2 className="w-2.5 h-2.5" />
                          On platform
                        </span>
                      )}
                      {!contact.linked_user_id && contact.merge_status === 'invite_sent' && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock className="w-2.5 h-2.5" />
                          Invited
                        </span>
                      )}
                      {moneyOwedBalances?.[contact.id] && moneyOwedBalances[contact.id] !== 0 && (
                        <span className={`inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[10px] font-medium border ${
                          moneyOwedBalances[contact.id] > 0
                            ? 'bg-green-50 text-green-700 border-green-200'
                            : 'bg-orange-50 text-orange-700 border-orange-200'
                        }`}>
                          <HandCoins className="w-2.5 h-2.5" />
                          {moneyOwedBalances[contact.id] > 0 ? `owes you` : `you owe`}
                        </span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="py-1 w-[250px]">{contact.email || '-'}</TableCell>
                  <TableCell className="py-1 w-[200px]">{contact.phone || '-'}</TableCell>
                  <TableCell className="py-1 w-[150px]">
                    {contact.status ? (
                      <span className={`inline-flex items-center px-2 py-0 rounded-full text-xs font-medium capitalize ${
                        contact.status.toLowerCase() === 'active'
                          ? 'bg-soft-green/30 text-forest-green'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {contact.status}
                      </span>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {!isLoading && contacts.length > 0 && totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <div className="text-sm text-slate-600">
            Showing {startIndex + 1}-{Math.min(endIndex, contacts.length)} of {contacts.length}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="h-8"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-sm text-slate-600">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="h-8"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

export default function Contacts() {
  const navigate = useNavigate();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogInitialType, setDialogInitialType] = useState('general');
  const [searchTerm, setSearchTerm] = useState('');
  const [connectionFilter, setConnectionFilter] = useState('all');
  const [currentPages, setCurrentPages] = useState({});
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [editingGroup, setEditingGroup] = useState(null);
  const [editingValue, setEditingValue] = useState('');
  const queryClient = useQueryClient();
  const { activeProfile } = useProfile();
  const { user } = useAuth();
  const [matchNotifications, setMatchNotifications] = useState([]);
  const isMobile = useIsMobile();

  React.useEffect(() => {
    if (activeProfile?.id) loadMatchNotifications();
  }, [activeProfile?.id]);

  const loadMatchNotifications = async () => {
    const { data } = await supabase
      .from('profile_match_notifications')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });
    setMatchNotifications(data || []);
  };

  const handleDismissMatch = async (id) => {
    setMatchNotifications(prev => prev.filter(n => n.id !== id));
    await supabase
      .from('profile_match_notifications')
      .update({ status: 'dismissed', acted_at: new Date().toISOString() })
      .eq('id', id);
  };

  const handleLinkMatch = async (notification) => {
    try {
      const { error } = await supabase
        .from('contacts')
        .update({ linked_user_id: notification.matched_user_id, connection_status: 'connected' })
        .eq('id', notification.contact_id);
      if (error) throw error;
      await supabase
        .from('profile_match_notifications')
        .update({ status: 'linked', acted_at: new Date().toISOString() })
        .eq('id', notification.id);
      setMatchNotifications(prev => prev.filter(n => n.id !== notification.id));
      toast.success(`Contact linked to ${notification.matched_display_name || notification.matched_email}`);
      queryClient.invalidateQueries(['contacts']);
    } catch {
      toast.error('Failed to link contact');
    }
  };

  React.useEffect(() => {
    const handleProfileSwitch = () => {
      queryClient.invalidateQueries();
    };
    window.addEventListener('profileSwitched', handleProfileSwitch);
    return () => {
      window.removeEventListener('profileSwitched', handleProfileSwitch);
    };
  }, [queryClient]);

  const { data: contacts = [], isLoading } = useQuery({
    queryKey: ['contacts', activeProfile?.id],
    queryFn: () => firstsavvy.entities.Contact.list('name'),
    enabled: !!activeProfile
  });

  const { data: moneyOwedBalances = {} } = useQuery({
    queryKey: ['money-owed-balances', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile) return {};
      const { data, error } = await firstsavvy.supabase
        .from('transactions')
        .select('contact_id, type, amount, category_account:chart_of_accounts!category_account_id(account_number)')
        .eq('profile_id', activeProfile.id)
        .eq('status', 'posted')
        .not('contact_id', 'is', null)
        .in('type', ['expense', 'income']);
      if (error) throw error;
      const balances = {};
      (data || []).forEach(t => {
        if (!t.contact_id) return;
        if (t.category_account?.account_number !== 1850) return;
        const current = balances[t.contact_id] || 0;
        if (t.type === 'expense') {
          balances[t.contact_id] = current + Math.abs(t.amount || 0);
        } else {
          balances[t.contact_id] = current - Math.abs(t.amount || 0);
        }
      });
      Object.keys(balances).forEach(k => { if (balances[k] === 0) delete balances[k]; });
      return balances;
    },
    enabled: !!activeProfile
  });

  const myContactId = useMemo(() => {
    if (!user?.id || !contacts) return null;
    const me = contacts.find(c => c.linked_user_id === user.id);
    return me?.id || null;
  }, [contacts, user?.id]);

  const { data: householdChildren = [] } = useQuery({
    queryKey: ['household-children-contacts', activeProfile?.id],
    queryFn: async () => {
      const { data, error } = await firstsavvy
        .from('child_profiles')
        .select('id, first_name, last_name, display_name, family_role, user_id, email, avatar_url')
        .eq('parent_profile_id', activeProfile.id)
        .eq('is_active', true)
        .order('first_name');
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeProfile?.id,
  });

  const householdName = activeProfile?.household_name || 'Household';

  const groupedContacts = useMemo(() => {
    const groups = { ungrouped: [], household: [] };

    contacts.forEach(contact => {
      const matchesSearch = searchTerm === '' || contact.name.toLowerCase().includes(searchTerm.toLowerCase());
      if (!matchesSearch) return;

      const matchesConnection =
        connectionFilter === 'all' ||
        (connectionFilter === 'connected' && contact.linked_user_id) ||
        (connectionFilter === 'invited' && !contact.linked_user_id && contact.merge_status === 'invite_sent') ||
        (connectionFilter === 'not_connected' && !contact.linked_user_id && contact.merge_status !== 'invite_sent');
      if (!matchesConnection) return;

      if (contact.family_role && contact.linked_user_id) {
        groups.household.push(contact);
      } else if (contact.group_name) {
        if (!groups[contact.group_name]) {
          groups[contact.group_name] = [];
        }
        groups[contact.group_name].push(contact);
      } else {
        groups.ungrouped.push(contact);
      }
    });

    // Add child_profiles as household contacts, but only if they don't already
    // have a real contact row (children with their own login get a real contact
    // created automatically, so they appear as normal contacts and open the
    // standard contact detail page instead of the child management page).
    const contactUserIds = new Set(contacts.map(c => c.linked_user_id).filter(Boolean));
    householdChildren.forEach(child => {
      if (child.user_id && contactUserIds.has(child.user_id)) return;

      const matchesSearch = searchTerm === '' || (child.display_name || `${child.first_name} ${child.last_name}`).toLowerCase().includes(searchTerm.toLowerCase());
      if (!matchesSearch) return;

      const matchesConnection =
        connectionFilter === 'all' ||
        (connectionFilter === 'connected' && child.user_id) ||
        (connectionFilter === 'not_connected' && !child.user_id);
      if (!matchesConnection) return;

      groups.household.push({
        id: `child-${child.id}`,
        name: child.display_name || `${child.first_name} ${child.last_name}`,
        email: child.email || null,
        phone: null,
        family_role: child.family_role || 'child',
        linked_user_id: child.user_id || null,
        connection_status: child.user_id ? 'connected' : 'not_checked',
        merge_status: 'manual',
        group_name: null,
        _isChildProfile: true,
        _childProfileId: child.id,
      });
    });

    // Sort household: current user first, then by name
    if (groups.household.length > 0) {
      groups.household.sort((a, b) => {
        const aIsMe = a.linked_user_id === user?.id ? 0 : 1;
        const bIsMe = b.linked_user_id === user?.id ? 0 : 1;
        if (aIsMe !== bIsMe) return aIsMe - bIsMe;
        return a.name.localeCompare(b.name);
      });
    }

    // Remove empty household group
    if (groups.household.length === 0) {
      delete groups.household;
    }

    return groups;
  }, [contacts, householdChildren, searchTerm, connectionFilter, user?.id]);

  const groupNames = useMemo(() => {
    return Object.keys(groupedContacts)
      .filter(name => name !== 'ungrouped' && name !== 'household')
      .sort();
  }, [groupedContacts]);

  useEffect(() => {
    setCurrentPages({});
  }, [searchTerm, connectionFilter]);

  const setPageForGroup = (groupName, page) => {
    setCurrentPages(prev => ({ ...prev, [groupName]: page }));
  };

  const toggleGroupCollapse = (groupName) => {
    setCollapsedGroups(prev => ({ ...prev, [groupName]: !prev[groupName] }));
  };

  const handleStartEdit = (groupName) => {
    setEditingGroup(groupName);
    setEditingValue(groupName);
  };

  const handleCancelEdit = () => {
    setEditingGroup(null);
    setEditingValue('');
  };

  const handleSaveGroupName = async () => {
    const oldName = editingGroup;
    const newName = editingValue.trim();

    if (!newName) {
      toast.error('Group name cannot be empty');
      return;
    }

    if (newName === oldName) {
      handleCancelEdit();
      return;
    }

    try {
      const contactsInGroup = groupedContacts[oldName];

      for (const contact of contactsInGroup) {
        await firstsavvy.entities.Contact.update(contact.id, {
          group_name: newName
        });
      }

      await queryClient.invalidateQueries(['contacts']);
      toast.success(`Group renamed to "${newName}"`);
      handleCancelEdit();
    } catch (error) {
      console.error('Error renaming group:', error);
      toast.error('Failed to rename group');
    }
  };

  return (
    <div className="px-4 md:px-6 pt-2 pb-4 md:pb-6 space-y-3">
      {/* Profile match notifications */}
      {matchNotifications.length > 0 && (
        <div className="space-y-2">
          {matchNotifications.map(n => (
            <div key={n.id} className="p-3 rounded-lg border border-blue-200 bg-blue-50">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center mt-0.5">
                  <Bell className="w-4 h-4 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">
                    <span className="font-semibold">{n.matched_display_name || n.matched_email}</span> just joined — they match a contact you already have.
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{n.matched_email} &middot; They own their own profile; linking just confirms they are the same person as your contact.</p>
                  <div className="flex gap-2 mt-2">
                    <Button
                      size="sm"
                      className="h-8 text-xs gap-1 bg-blue-600 hover:bg-blue-700"
                      onClick={() => handleLinkMatch(n)}
                    >
                      <UserPlus className="w-3 h-3" />
                      Link contact
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 text-xs text-slate-500 hover:text-slate-700"
                      onClick={() => handleDismissMatch(n.id)}
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Toolbar */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Search contacts..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9 w-full bg-background shadow-sm"
            />
          </div>
          {!isMobile && (
            <>
              <Select value={connectionFilter} onValueChange={setConnectionFilter}>
                <SelectTrigger className="h-9 text-sm shrink-0 w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All contacts</SelectItem>
                  <SelectItem value="connected">On platform</SelectItem>
                  <SelectItem value="invited">Invited</SelectItem>
                  <SelectItem value="not_connected">Not connected</SelectItem>
                </SelectContent>
              </Select>
              <Button
                size="sm"
                onClick={() => { setDialogInitialType('general'); setDialogOpen(true); }}
                className="bg-primary hover:bg-primary/90 h-9 shrink-0"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Contact
              </Button>
            </>
          )}
          {isMobile && (
            <>
              <Select value={connectionFilter} onValueChange={setConnectionFilter}>
                <SelectTrigger className="h-9 w-9 p-0 shrink-0 justify-center bg-background shadow-sm [&>span]:hidden [&>svg:last-child]:hidden">
                  <SlidersHorizontal className={`w-4 h-4 ${connectionFilter !== 'all' ? 'text-primary' : 'text-slate-500'}`} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All contacts</SelectItem>
                  <SelectItem value="connected">On platform</SelectItem>
                  <SelectItem value="invited">Invited</SelectItem>
                  <SelectItem value="not_connected">Not connected</SelectItem>
                </SelectContent>
              </Select>
              <Button
                size="icon"
                variant="outline"
                className="h-9 w-9 shrink-0"
                onClick={() => { setDialogInitialType('general'); setDialogOpen(true); }}
              >
                <Plus className="w-4 h-4" />
              </Button>
            </>
          )}
        </div>
      </div>

      <Collapsible open={!collapsedGroups['household']} onOpenChange={() => toggleGroupCollapse('household')}>
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-2 pt-4 px-4 border-b">
            <CollapsibleTrigger className="flex items-center w-full hover:bg-slate-50 -mx-4 px-4 py-1 rounded">
              {collapsedGroups['household'] ? (
                <ChevronDown className="w-4 h-4 text-slate-500 mr-2 flex-shrink-0" />
              ) : (
                <ChevronUp className="w-4 h-4 text-slate-500 mr-2 flex-shrink-0" />
              )}
              <div className="flex items-center gap-2">
                <Home className="w-4 h-4 text-rose-500" />
                <CardTitle className="text-base font-semibold">{householdName}</CardTitle>
                <span className="text-xs text-slate-500 font-normal">
                  ({groupedContacts.household?.length || 0})
                </span>
              </div>
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="p-4">
              <ContactsTable
                contacts={groupedContacts.household || []}
                isLoading={isLoading}
                onContactClick={(id) => {
                  if (id === myContactId) {
                    navigate('/contacts/my-card');
                  } else if (typeof id === 'string' && id.startsWith('child-')) {
                    navigate(`/contacts/family/${id.replace('child-', '')}`);
                  } else {
                    navigate(`/contacts/${id}`);
                  }
                }}
                currentPage={currentPages['household'] || 1}
                setCurrentPage={(page) => setPageForGroup('household', page)}
                groupName={null}
                isMobile={isMobile}
                currentUserId={user?.id}
                moneyOwedBalances={moneyOwedBalances}
              />
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      <Collapsible open={!collapsedGroups['ungrouped']} onOpenChange={() => toggleGroupCollapse('ungrouped')}>
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-2 pt-4 px-4 border-b">
            <CollapsibleTrigger className="flex items-center w-full hover:bg-slate-50 -mx-4 px-4 py-1 rounded">
              {collapsedGroups['ungrouped'] ? (
                <ChevronDown className="w-4 h-4 text-slate-500 mr-2 flex-shrink-0" />
              ) : (
                <ChevronUp className="w-4 h-4 text-slate-500 mr-2 flex-shrink-0" />
              )}
              <div className="flex items-center gap-2">
                <CardTitle className="text-base font-semibold">General Contacts</CardTitle>
                <span className="text-xs text-slate-500 font-normal">
                  ({groupedContacts.ungrouped.length})
                </span>
              </div>
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="p-4">
              <ContactsTable
                contacts={groupedContacts.ungrouped}
                isLoading={isLoading}
                onContactClick={(id) => id === myContactId ? navigate('/contacts/my-card') : navigate(`/contacts/${id}`)}
                currentPage={currentPages['ungrouped'] || 1}
                setCurrentPage={(page) => setPageForGroup('ungrouped', page)}
                groupName={null}
                isMobile={isMobile}
                currentUserId={user?.id}
                moneyOwedBalances={moneyOwedBalances}
              />
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {groupNames.map(groupName => {
        const groupContacts = groupedContacts[groupName];

        return (
          <Collapsible
            key={groupName}
            open={!collapsedGroups[groupName]}
            onOpenChange={() => toggleGroupCollapse(groupName)}
          >
            <Card className="shadow-sm border-slate-200">
              <CardHeader className="pb-2 pt-4 px-4 border-b">
                <div className="flex items-center gap-2 w-full">
                  <CollapsibleTrigger
                    className="flex items-center hover:bg-slate-50 p-1 rounded"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {collapsedGroups[groupName] ? (
                      <ChevronDown className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    ) : (
                      <ChevronUp className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    )}
                  </CollapsibleTrigger>
                  <div className="flex items-center gap-2 flex-1">
                    {editingGroup === groupName ? (
                      <div className="flex items-center gap-1">
                        <Input
                          value={editingValue}
                          onChange={(e) => setEditingValue(e.target.value)}
                          className="h-7 text-base font-semibold w-auto"
                          style={{ width: `${Math.max(editingValue.length * 8 + 20, 100)}px` }}
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleSaveGroupName();
                            } else if (e.key === 'Escape') {
                              handleCancelEdit();
                            }
                          }}
                          onBlur={handleSaveGroupName}
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 hover:bg-green-50"
                          onClick={handleSaveGroupName}
                        >
                          <Check className="w-4 h-4 text-green-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 hover:bg-red-50"
                          onClick={handleCancelEdit}
                        >
                          <X className="w-4 h-4 text-red-600" />
                        </Button>
                      </div>
                    ) : (
                      <>
                        <CardTitle
                          className="text-base font-semibold cursor-pointer hover:text-slate-600"
                          onClick={() => handleStartEdit(groupName)}
                        >
                          {groupName}
                        </CardTitle>
                        <span className="text-xs text-slate-500 font-normal">
                          ({groupContacts.length})
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CollapsibleContent>
                <CardContent className="p-4">
                  <ContactsTable
                    contacts={groupContacts}
                    isLoading={isLoading}
                    onContactClick={(id) => id === myContactId ? navigate('/contacts/my-card') : navigate(`/contacts/${id}`)}
                    currentPage={currentPages[groupName] || 1}
                    setCurrentPage={(page) => setPageForGroup(groupName, page)}
                    groupName={groupName}
                    isMobile={isMobile}
                    currentUserId={user?.id}
                    moneyOwedBalances={moneyOwedBalances}
                  />
                </CardContent>
              </CollapsibleContent>
            </Card>
          </Collapsible>
        );
      })}


      <AddContactSheet
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setDialogInitialType('general');
        }}
        initialType={dialogInitialType}
      />
    </div>
  );
}
