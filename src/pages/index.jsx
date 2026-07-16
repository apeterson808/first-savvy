import Layout from "./Layout.jsx";
import Login from "./Login";
import AuthCallback from "./AuthCallback";
import Tasks from "./Tasks";
import Dashboard from "./Dashboard";
import Banking from "./Banking";
import Budgeting from "./Budgeting";
import NetWorth from "./NetWorth";
import Investments from "./Investments";
import CreditScore from "./CreditScore";
import Contacts from "./Contacts";
import ContactDetail from "./ContactDetail";
import AccountDetail from "./AccountDetail";
import ExpenseCategoryDetail from "./ExpenseCategoryDetail";
import Settings from "./Settings";
import UserSettings from "./UserSettings";
import Goals from "./Goals";
import Calendar from "./Calendar";
import PasswordVault from "./PasswordVault";
import Integrations from "./Integrations";
import Affiliate from "./Affiliate";
import EstatePlanning from "./EstatePlanning";
import ConnectionDetail from "./ConnectionDetail";
import ClaimProfile from "./ClaimProfile";
import Profiles from "./Profiles";
import ChildProfileSelector from "@/components/children/ChildProfileSelector";
import PendingHouseholdScreen from "./PendingHouseholdScreen";
import { Route, Routes, useLocation, Navigate } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useProfile } from '@/contexts/ProfileContext';
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown';
import { useAuth } from '@/contexts/AuthContext';

function FixedAvatar() {
    const { user } = useAuth();
    if (!user) return null;
    return (
        <div className="fixed top-3 right-3 z-[60]">
            <UserAvatarDropdown />
        </div>
    );
}

const PAGES = {

    Dashboard: Dashboard,

    Tasks: Tasks,

    Banking: Banking,

    Budgeting: Budgeting,

    Goals: Goals,

    Calendar: Calendar,

    NetWorth: NetWorth,

    Investments: Investments,

    CreditScore: CreditScore,

    Contacts: Contacts,

    Integrations: Integrations,

    PasswordVault: PasswordVault,

    Affiliate: Affiliate,

    EstatePlanning: EstatePlanning,

    Settings: Settings,
    UserSettings: UserSettings,

}

function _getCurrentPage(url) {
    if (url.endsWith('/')) {
        url = url.slice(0, -1);
    }

    const pathParts = url.split('/').filter(Boolean);

    if (pathParts.length === 0) {
        return 'Dashboard';
    }

    const firstPart = pathParts[0];
    const pageName = Object.keys(PAGES).find(page => page.toLowerCase() === firstPart.toLowerCase());

    return pageName || Object.keys(PAGES)[0];
}

export default function Pages() {
    const location = useLocation();
    const currentPage = _getCurrentPage(location.pathname);
    const { householdPending, refreshHouseholdStatus } = useProfile();

    const isAuthRoute = location.pathname === '/login' ||
                        location.pathname === '/auth/callback' ||
                        location.pathname.startsWith('/invite/') ||
                        location.pathname === '/select-child-profile' ||
                        location.pathname === '/profiles';

    const isFullScreenRoute = location.pathname === '/UserSettings';

    if (isFullScreenRoute) {
        return (
            <ProtectedRoute>
                <FixedAvatar />
                <Routes>
                    <Route path="/UserSettings" element={<UserSettings />} />
                </Routes>
            </ProtectedRoute>
        );
    }

    if (isAuthRoute) {
        return (
            <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/invite/:token" element={<ClaimProfile />} />
                <Route path="/select-child-profile" element={<ChildProfileSelector />} />
                <Route path="/profiles" element={<ProtectedRoute><><Profiles /><FixedAvatar /></></ProtectedRoute>} />
            </Routes>
        );
    }

    if (householdPending) {
        return (
            <ProtectedRoute>
                <PendingHouseholdScreen onStatusChange={refreshHouseholdStatus} />
            </ProtectedRoute>
        );
    }

    return (
        <ProtectedRoute>
            <FixedAvatar />
            <Layout currentPageName={currentPage}>
                <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/Dashboard" element={<Dashboard />} />
                    <Route path="/Banking" element={<Banking />} />
                    <Route path="/Banking/account/:id" element={<AccountDetail />} />
                    <Route path="/Budgeting" element={<Budgeting />} />
                    <Route path="/Budgeting/category/:id" element={<AccountDetail />} />
                    <Route path="/Tasks" element={<Tasks />} />
                    <Route path="/Goals" element={<Goals />} />
                    <Route path="/Calendar" element={<Calendar />} />
                    <Route path="/NetWorth" element={<NetWorth />} />
                    <Route path="/Investments" element={<Investments />} />
                    <Route path="/CreditScore" element={<CreditScore />} />
                    <Route path="/Contacts" element={<Contacts />} />
                    <Route path="/Contacts/:id" element={<ContactDetail />} />
                    <Route path="/Contacts/family/:id" element={<ConnectionDetail />} />
                    <Route path="/Connections" element={<Navigate to="/Contacts" replace />} />
                    <Route path="/Connections/:id" element={<Navigate to="/Contacts" replace />} />
                    <Route path="/Integrations" element={<Integrations />} />
                    <Route path="/PasswordVault" element={<PasswordVault />} />
                    <Route path="/Affiliate" element={<Affiliate />} />
                    <Route path="/EstatePlanning" element={<EstatePlanning />} />
                    <Route path="/Rules" element={<Navigate to="/Banking?tab=rules" replace />} />
                    <Route path="/Settings" element={<Settings />} />
                </Routes>
            </Layout>
        </ProtectedRoute>
    );
}