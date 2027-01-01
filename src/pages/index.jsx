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
import Settings from "./Settings";
import UserSettings from "./UserSettings";
import Admin from "./Admin";
import Goals from "./Goals";
import Calendar from "./Calendar";
import PasswordVault from "./PasswordVault";
import Integrations from "./Integrations";
import Affiliate from "./Affiliate";
import EstatePlanning from "./EstatePlanning";
import Privacy from "./Privacy";
import MoneyGatePage from "./MoneyGatePage";
import Upgrade from "./Upgrade";
import HouseholdScreen from "./HouseholdScreen";
import { HomeRoute } from "./Landing";
import ConnectionDetail from "./ConnectionDetail";
import MyCard from "./MyCard";
import Profiles from "./Profiles";
import ChildProfileSelector from "@/components/children/ChildProfileSelector";
import { Route, Routes, useLocation, Navigate } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile, usePlanMode } from '@/contexts/ProfileContext';

function FixedAvatar() {
    const { user } = useAuth();
    if (!user) return null;
    return (
        <div className="fixed top-3 right-3 z-[49]">
            <UserAvatarDropdown />
        </div>
    );
}

const PAGES = {

    Dashboard: Dashboard,

    Tasks: Tasks,

    Family: HouseholdScreen,

    Today: HouseholdScreen,

    Rewards: HouseholdScreen,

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

const MONEY_ONLY_PAGES = new Set([
    'Banking', 'Budgeting', 'Goals', 'NetWorth', 'Investments', 'CreditScore',
    'EstatePlanning', 'Integrations', 'PasswordVault', 'Affiliate',
]);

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
    const { isFamilyMode, householdEnabled } = usePlanMode();
    const { activeProfile, viewingChildProfile } = useProfile();

    const isAuthRoute = location.pathname === '/' ||
                        location.pathname === '/login' ||
                        location.pathname === '/auth/callback' ||
                        location.pathname === '/select-child-profile' ||
                        location.pathname === '/profiles' ||
                        location.pathname === '/upgrade' ||
                        location.pathname === '/privacy';

    const isFullScreenRoute = location.pathname === '/UserSettings' || location.pathname === '/Admin';

    if (isFullScreenRoute) {
        return (
            <ProtectedRoute>
                <FixedAvatar />
                <Routes>
                    <Route path="/UserSettings" element={<UserSettings />} />
                    <Route path="/Admin" element={<Admin />} />
                </Routes>
            </ProtectedRoute>
        );
    }

    if (isAuthRoute) {
        return (
            <Routes>
                <Route path="/" element={<HomeRoute />} />
                <Route path="/login" element={<Login />} />
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/select-child-profile" element={<ChildProfileSelector />} />
                <Route path="/profiles" element={<ProtectedRoute><><Profiles /><FixedAvatar /></></ProtectedRoute>} />
                <Route path="/upgrade" element={<ProtectedRoute><><Upgrade /><FixedAvatar /></></ProtectedRoute>} />
                <Route path="/privacy" element={<Privacy />} />
            </Routes>
        );
    }

    // Family plan: the household screen IS the app — one screen, top tabs, no side nav.
    // Only exception: child logins keep their existing chromeless child dashboard flow.
    const isHouseholdScreenRoute = location.pathname === '/Family' || location.pathname === '/family';
    // While a kid's profile is being viewed (parent-selected or kid login), /Dashboard must
    // reach Dashboard.jsx so the child dashboard renders instead of the household screen.
    const childViewActive = !!viewingChildProfile || !!activeProfile?.is_child_profile;
    const useHouseholdAsApp = isFamilyMode && !childViewActive && !householdScreenBlocked(location.pathname);
    const householdRoutes = (
        <Routes>
            <Route path="/" element={<HouseholdScreen />} />
            <Route path="/Family" element={<HouseholdScreen />} />
            <Route path="/Today" element={<HouseholdScreen />} />
            <Route path="/Calendar" element={<HouseholdScreen initialTab="calendar" />} />
            <Route path="/Tasks" element={<HouseholdScreen initialTab="tasks" />} />
            <Route path="/Rewards" element={<HouseholdScreen initialTab="rewards" />} />
            <Route path="/Meals" element={<HouseholdScreen initialTab="meals" />} />
            <Route path="/Dashboard" element={<HouseholdScreen />} />
            <Route path="/Settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/Family" replace />} />
        </Routes>
    );

    return (
        <ProtectedRoute>
            {useHouseholdAsApp ? (
                <>
                    <FixedAvatar />
                    {householdRoutes}
                </>
            ) : (
                <Layout currentPageName={currentPage}>
                    <Routes>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/Dashboard" element={<Dashboard />} />
                        <Route path="/Today" element={<Navigate to="/Family?tab=calendar" replace />} />
                        <Route path="/Family" element={<HouseholdScreen />} />
                        <Route path="/Rewards" element={<HouseholdScreen initialTab="rewards" />} />
                        <Route path="/Banking" element={isFamilyMode ? <MoneyGatePage pageName="Banking" /> : <Banking />} />
                        <Route path="/Banking/account/:id" element={isFamilyMode ? <MoneyGatePage pageName="Banking" /> : <AccountDetail />} />
                        <Route path="/Budgeting" element={isFamilyMode ? <MoneyGatePage pageName="Budgeting" /> : <Budgeting />} />
                        <Route path="/Budgeting/category/:id" element={isFamilyMode ? <MoneyGatePage pageName="Budgeting" /> : <AccountDetail />} />
                        <Route path="/Tasks" element={<Tasks />} />
                        <Route path="/Goals" element={isFamilyMode ? <MoneyGatePage pageName="Planning & Saving" /> : <Goals />} />
                        <Route path="/Calendar" element={<Calendar />} />
                        <Route path="/NetWorth" element={isFamilyMode ? <MoneyGatePage pageName="Net Worth" /> : <NetWorth />} />
                        <Route path="/Investments" element={isFamilyMode ? <MoneyGatePage pageName="Investments" /> : <Investments />} />
                        <Route path="/CreditScore" element={isFamilyMode ? <MoneyGatePage pageName="Credit Score" /> : <CreditScore />} />
                        <Route path="/Contacts" element={<Contacts />} />
                        <Route path="/Contacts/my-card" element={<MyCard />} />
                        <Route path="/Contacts/:id" element={<ContactDetail />} />
                        <Route path="/Contacts/family/:id" element={<ConnectionDetail />} />
                        <Route path="/Connections" element={<Navigate to="/Contacts" replace />} />
                        <Route path="/Connections/:id" element={<Navigate to="/Contacts" replace />} />
                        <Route path="/Integrations" element={isFamilyMode ? <MoneyGatePage pageName="Integrations" /> : <Integrations />} />
                        <Route path="/PasswordVault" element={isFamilyMode ? <MoneyGatePage pageName="Password Vault" /> : <PasswordVault />} />
                        <Route path="/Affiliate" element={isFamilyMode ? <MoneyGatePage pageName="Affiliate" /> : <Affiliate />} />
                        <Route path="/EstatePlanning" element={isFamilyMode ? <MoneyGatePage pageName="Estate Planning" /> : <EstatePlanning />} />
                        <Route path="/Rules" element={isFamilyMode ? <MoneyGatePage pageName="Banking" /> : <Navigate to="/Banking?tab=rules" replace />} />
                        <Route path="/Settings" element={<Settings />} />
                    </Routes>
                </Layout>
            )}
        </ProtectedRoute>
    );
}

function householdScreenBlocked(pathname) {
    // Paths that must keep the full Layout even in family mode (full-screen tools).
    return pathname === '/Settings' || pathname.startsWith('/UserSettings') || pathname.startsWith('/Admin');
}
