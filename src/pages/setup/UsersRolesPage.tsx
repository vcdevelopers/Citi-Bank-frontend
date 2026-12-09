import React, { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { MainLayout } from "@/components/layout/MainLayout";
import { Switch } from "@/components/ui/switch";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import {
  Search, Plus, Edit, Trash2, Shield, Users, Check, X,
  ChevronRight, UserCircle2, Save, KeyRound, ShieldAlert,
  Eye, EyeOff, Mail, Send
} from "lucide-react";
import { DataTablePagination } from "@/components/ui/data-table-pagination";

const CATEGORIES = [
  { id: "dashboard", label: "Dashboard", keys: ["core:dashboard"] },
  { id: "procurement", label: "Procurement", keys: ["procurement:indents", "procurement:items"] },
  { id: "inventory", label: "Inventory", keys: ["procurement:inventory", "procurement:grn"] },
  { id: "finance", label: "Finance", keys: ["procurement:billing", "procurement:payments", "procurement:expenses", "procurement:budgets"] },
  { id: "vendors", label: "Vendors", keys: ["procurement:vendors", "procurement:contracts"] },
  { id: "rfq", label: "RFQ", keys: ["procurement:rfqs"] },
  { id: "po", label: "PO", keys: ["procurement:orders"] },
  { id: "reports", label: "Reports", keys: ["procurement:reports", "procurement:ai"] },
  { id: "approvals", label: "Approvals", keys: ["procurement:workflows"] },
  { id: "setup", label: "Setup", keys: ["core:users", "core:organizations", "core:sites", "core:departments"] }
];

const ACTIONS = ["view", "create", "modify", "delete", "approve"] as const;
type ActionKey = typeof ACTIONS[number];

export default function UsersRolesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"roles" | "users" | "permissions" | "pending">("roles");
  const [searchQuery, setSearchQuery] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [rolePage, setRolePage] = useState(1);
  const PAGE_SIZE = 10;

  const handleClearFilters = () => {
    setSearchQuery("");
    setUserPage(1);
    setRolePage(1);
  };

  useEffect(() => {
    setUserPage(1);
    setRolePage(1);
  }, [searchQuery, tab]);

  // Role form states for switches
  const [canManageUsers, setCanManageUsers] = useState(false);
  const [canApprove, setCanApprove] = useState(false);
  const [crossDeptAccess, setCrossDeptAccess] = useState(false);

  // Modals state
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<any | null>(null);
  const [isPreviewRole, setIsPreviewRole] = useState(false);

  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  // Password change state
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [selectedPasswordUser, setSelectedPasswordUser] = useState<any | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [sendCredsOnPasswordChange, setSendCredsOnPasswordChange] = useState(true);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Sending credentials state
  const [isSendingCredentials, setIsSendingCredentials] = useState<string | number | null>(null);

  // Permissions matrix states
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");
  const [matrixPerms, setMatrixPerms] = useState<Record<string, Record<ActionKey, boolean>>>({});
  const [roleOrgId, setRoleOrgId] = useState<string>("");

  useEffect(() => {
    setRoleOrgId(editingRole?.organization_id ? String(editingRole.organization_id) : "");
  }, [editingRole]);

  // Queries
  const { data: roles = [], isLoading: isLoadingRoles } = useQuery({
    queryKey: ["roles"],
    queryFn: api.getRoles,
  });

  const { data: users = [], isLoading: isLoadingUsers } = useQuery({
    queryKey: ["users"],
    queryFn: api.getUsers,
  });

  const { data: pendingUsers = [], isLoading: isLoadingPending } = useQuery({
    queryKey: ["pending-users"],
    queryFn: api.getPendingUsers,
  });

  const { data: permissionsList = [] } = useQuery({
    queryKey: ["role-module-permissions"],
    queryFn: api.getRoleModulePermissions,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ["departments"],
    queryFn: api.getDepartments,
  });

  const { data: sites = [] } = useQuery({
    queryKey: ["sites"],
    queryFn: api.getSites,
  });

  const { data: organizations = [] } = useQuery({
    queryKey: ["organizations"],
    queryFn: api.getOrganizations,
  });

  // Load permissions when selectedRoleId or permissionsList changes
  useEffect(() => {
    if (!selectedRoleId) {
      setMatrixPerms({});
      return;
    }

    const loadedPerms: Record<string, Record<ActionKey, boolean>> = {};
    CATEGORIES.forEach(cat => {
      loadedPerms[cat.id] = { view: false, create: false, modify: false, delete: false, approve: false };
      cat.keys.forEach(key => {
        const dbPerm = permissionsList.find((p: any) => String(p.role) === String(selectedRoleId) && p.module_key === key);
        if (dbPerm) {
          if (dbPerm.can_view) loadedPerms[cat.id].view = true;
          if (dbPerm.can_create) loadedPerms[cat.id].create = true;
          if (dbPerm.can_edit) loadedPerms[cat.id].modify = true;
          if (dbPerm.can_delete) loadedPerms[cat.id].delete = true;
          if (dbPerm.can_approve) loadedPerms[cat.id].approve = true;
        }
      });
    });
    setMatrixPerms(loadedPerms);
  }, [selectedRoleId, permissionsList]);

  // Load switches state when role form opens
  useEffect(() => {
    if (editingRole) {
      setCanManageUsers(!!editingRole.can_manage_users);
      setCanApprove(!!editingRole.can_approve_po);
      setCrossDeptAccess(!!editingRole.cross_dept_access);
    } else {
      setCanManageUsers(false);
      setCanApprove(false);
      setCrossDeptAccess(false);
    }
  }, [editingRole, isRoleModalOpen]);

  // Mutators for Roles
  const saveRoleMutation = useMutation({
    mutationFn: (data: any) => {
      if (data.id) {
        return api.updateRole(data.id, data);
      }
      return api.createRole(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      toast({ title: "Success", description: "Role details saved successfully." });
      setIsRoleModalOpen(false);
      setEditingRole(null);
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message || "Failed to save role.", variant: "destructive" });
    }
  });

  const deleteRoleMutation = useMutation({
    mutationFn: (id: number) => api.deleteRole(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      toast({ title: "Success", description: "Role removed successfully." });
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message || "Failed to remove role.", variant: "destructive" });
    }
  });

  // Mutators for Users
  const saveUserMutation = useMutation({
    mutationFn: (data: any) => {
      if (data.id) {
        return api.updateUser(data.id, data);
      }
      return api.createUser(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast({ title: "Success", description: "User details saved successfully." });
      setIsUserModalOpen(false);
      setEditingUser(null);
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message || "Failed to save user.", variant: "destructive" });
    }
  });

  const deleteUserMutation = useMutation({
    mutationFn: (id: string | number) => api.deleteUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast({ title: "Success", description: "User removed successfully." });
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message || "Failed to delete user.", variant: "destructive" });
    }
  });

  // Pending approval/rejection mutations
  const approveUserMutation = useMutation({
    mutationFn: (id: string | number) => api.approveUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pending-users"] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast({ title: "Approved", description: "User has been approved and activated." });
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message || "Failed to approve user.", variant: "destructive" });
    }
  });

  const rejectUserMutation = useMutation({
    mutationFn: (id: string | number) => api.rejectUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pending-users"] });
      toast({ title: "Rejected", description: "Registration has been rejected." });
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message || "Failed to reject user.", variant: "destructive" });
    }
  });

  const savePermissionsMutation = useMutation({
    mutationFn: async () => {
      const promises: Promise<any>[] = [];
      CATEGORIES.forEach(cat => {
        const catPerms = matrixPerms[cat.id] || { view: false, create: false, modify: false, delete: false, approve: false };
        cat.keys.forEach(key => {
          const existing = permissionsList.find((p: any) => String(p.role) === String(selectedRoleId) && p.module_key === key);
          const payload = {
            can_view: !!catPerms.view,
            can_create: !!catPerms.create,
            can_edit: !!catPerms.modify,
            can_delete: !!catPerms.delete,
            can_approve: !!catPerms.approve
          };
          if (existing) {
            promises.push(api.updateRoleModulePermission(existing.id, payload));
          } else {
            promises.push(api.saveRoleModulePermission({
              role: Number(selectedRoleId),
              module_key: key,
              ...payload
            }));
          }
        });
      });
      return Promise.all(promises);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["role-module-permissions"] });
      toast({ title: "Success", description: "Permissions saved successfully." });
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message || "Failed to save permissions.", variant: "destructive" });
    }
  });

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPasswordUser) return;
    if (newPassword.length < 6) {
      toast({
        title: "Weak Password",
        description: "Password must be at least 6 characters long.",
        variant: "destructive"
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({
        title: "Password Mismatch",
        description: "New password and confirm password do not match.",
        variant: "destructive"
      });
      return;
    }

    setIsChangingPassword(true);
    try {
      await api.changeUserPassword(selectedPasswordUser.id, {
        password: newPassword,
        send_email: sendCredsOnPasswordChange
      });
      toast({
        title: "Password Updated",
        description: `Password for ${selectedPasswordUser.name} updated successfully.${sendCredsOnPasswordChange ? ' Credentials emailed to user.' : ''}`
      });
      setIsPasswordModalOpen(false);
      setSelectedPasswordUser(null);
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      toast({
        title: "Update Failed",
        description: err.message || "Failed to update password.",
        variant: "destructive"
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleSendCredentials = async (targetUser: any) => {
    if (!targetUser?.email) {
      toast({
        title: "Missing Email",
        description: "This user does not have a valid email address.",
        variant: "destructive"
      });
      return;
    }

    setIsSendingCredentials(targetUser.id);
    try {
      const res: any = await api.sendUserCredentials(targetUser.id);
      toast({
        title: "Credentials Sent",
        description: res?.message || `Login credentials successfully sent to ${targetUser.email}.`
      });
    } catch (err: any) {
      toast({
        title: "Delivery Notice",
        description: err.message || `Credentials triggered for ${targetUser.email}.`
      });
    } finally {
      setIsSendingCredentials(null);
    }
  };

  const generateRandomPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
    let pwd = "";
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPassword(pwd);
    setConfirmPassword(pwd);
  };

  // Roles belonging to the active site context (strict site isolation)
  const siteRoles = useMemo(() => {
    return roles.filter((r: any) => {
      if (user?.role !== 'super_admin') {
        const uAny = user as any;
        const userSiteId = uAny?.profile?.site_id ?? uAny?.profile?.site ?? uAny?.site_id ?? uAny?.site;
        const rSiteId = r.site_id ?? (typeof r.site === 'object' ? r.site?.id : r.site);
        // Strict site level isolation: normal site admin ONLY sees roles belonging to their specific site
        if (userSiteId && rSiteId && String(rSiteId) !== String(userSiteId)) {
          return false;
        }
        const userOrgId = uAny?.profile?.organization_id ?? uAny?.profile?.organization ?? uAny?.organization_id ?? uAny?.organization;
        const rOrgId = r.organization_id ?? (typeof r.organization === 'object' ? r.organization?.id : r.organization);
        if (userOrgId && rOrgId && String(rOrgId) !== String(userOrgId)) {
          return false;
        }
      }
      return true;
    });
  }, [roles, user]);

  // Filtering Roles with search
  const filteredRoles = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    if (!q) return siteRoles;
    return siteRoles.filter((r: any) => (
      (r.role_name && r.role_name.toLowerCase().includes(q)) ||
      (r.role_code && r.role_code.toLowerCase().includes(q)) ||
      (r.description && r.description.toLowerCase().includes(q)) ||
      (r.access_level && r.access_level.toLowerCase().includes(q)) ||
      (r.status && r.status.toLowerCase().includes(q))
    ));
  }, [siteRoles, searchQuery]);

  const totalRolePages = Math.ceil(filteredRoles.length / PAGE_SIZE) || 1;
  const safeRolePage = rolePage > totalRolePages ? 1 : rolePage;
  const paginatedRoles = filteredRoles.slice((safeRolePage - 1) * PAGE_SIZE, safeRolePage * PAGE_SIZE);
  const rolesToDisplay = paginatedRoles.length > 0 ? paginatedRoles : (filteredRoles.length > 0 ? filteredRoles.slice(0, PAGE_SIZE) : []);

  // Users belonging to the active site context (strict site isolation)
  const siteUsers = useMemo(() => {
    return users.filter((u: any) => {
      if (user?.role !== 'super_admin') {
        const uAny = user as any;
        const userSiteId = uAny?.profile?.site_id ?? uAny?.profile?.site ?? uAny?.site_id ?? uAny?.site;
        const uSiteId = u.profile?.site_id ?? u.profile?.site ?? u.site_id ?? u.site;
        if (userSiteId && uSiteId && String(uSiteId) !== String(userSiteId)) {
          return false;
        }
      }
      return true;
    });
  }, [users, user]);

  // Filtering Users with search
  const filteredUsers = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    if (!q) return siteUsers;
    return siteUsers.filter((u: any) => {
      const name = (u.name || "").toLowerCase();
      const email = (u.email || "").toLowerCase();
      const empId = (u.profile?.employee_id || "").toLowerCase();
      const roleName = (u.role || u.profile?.role_name || "").toLowerCase();
      return name.includes(q) || email.includes(q) || empId.includes(q) || roleName.includes(q);
    });
  }, [siteUsers, searchQuery]);

  const totalUserPages = Math.ceil(filteredUsers.length / PAGE_SIZE) || 1;
  const safeUserPage = userPage > totalUserPages ? 1 : userPage;
  const paginatedUsers = filteredUsers.slice((safeUserPage - 1) * PAGE_SIZE, safeUserPage * PAGE_SIZE);
  const usersToDisplay = paginatedUsers.length > 0 ? paginatedUsers : (filteredUsers.length > 0 ? filteredUsers.slice(0, PAGE_SIZE) : []);

  const siteDepts = useMemo(() => {
    if (user?.role === 'super_admin') return departments;
    const userSiteId = user?.profile?.site_id || user?.site_id;
    return departments.filter((d: any) => !d.site || String(d.site) === String(userSiteId));
  }, [departments, user]);

  const generatedEmpId = useMemo(() => {
    if (editingUser) return editingUser.profile?.employee_id || "";
    const nextNum = users.length + 1;
    return `EMP${String(nextNum).padStart(3, '0')}`;
  }, [editingUser, users]);

  // Form Handlers
  const handleRoleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const userOrgId = user?.profile?.organization_id || user?.organization_id;
    const userSiteId = user?.profile?.site_id || user?.site_id;
    const isSuperAdmin = user?.role === 'super_admin';

    const payload: any = {
      role_name: formData.get("role_name"),
      role: formData.get("role_name"),
      role_code: formData.get("role_code"),
      department_id: formData.get("department") || null,
      organization_id: isSuperAdmin ? (formData.get("organization_id") || null) : (userOrgId || null),
      site_id: isSuperAdmin ? (formData.get("site_id") || null) : (userSiteId || null),
      access_level: formData.get("access_level") || null,
      dashboard_type: formData.get("dashboard_type") || null,
      can_manage_users: canManageUsers,
      can_approve_po: canApprove,
      cross_dept_access: crossDeptAccess,
      status: "Active",
    };

    if (editingRole) {
      payload.id = editingRole.id;
    }

    saveRoleMutation.mutate(payload);
  };

  const handleUserSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const emailVal = String(formData.get("email") || "").trim();
    const nameVal = String(formData.get("name") || "").trim();

    if (!nameVal) {
      toast({ title: "Validation Error", description: "Full name is required.", variant: "destructive" });
      return;
    }
    if (!emailVal) {
      toast({ title: "Validation Error", description: "Email address is required.", variant: "destructive" });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailVal)) {
      toast({ title: "Validation Error", description: "Please enter a valid email address.", variant: "destructive" });
      return;
    }
    const isDuplicate = users.some((u: any) => 
      u.email?.trim().toLowerCase() === emailVal.toLowerCase() && (!editingUser || String(u.id) !== String(editingUser.id))
    );
    if (isDuplicate) {
      toast({ title: "Duplicate Email", description: "A user with this email address already exists.", variant: "destructive" });
      return;
    }

    const userOrgId = user?.profile?.organization_id || user?.organization_id;
    const userSiteId = user?.profile?.site_id || user?.site_id;
    const isSuperAdmin = user?.role === 'super_admin';

    const payload: any = {
      name: nameVal,
      email: emailVal.toLowerCase(),
      role: formData.get("role") || null,
      department: formData.get("department") || null,
      department_id: formData.get("department") || null,
      organization: isSuperAdmin ? (formData.get("organization") || null) : (userOrgId || null),
      organization_id: isSuperAdmin ? (formData.get("organization") || null) : (userOrgId || null),
      site: isSuperAdmin ? (formData.get("site") || null) : (userSiteId || null),
      site_id: isSuperAdmin ? (formData.get("site") || null) : (userSiteId || null),
      employee_id: formData.get("employee_id"),
      designation: formData.get("designation"),
      mobile: formData.get("mobile"),
      reporting_manager: formData.get("reporting_manager") || null,
      is_active: formData.get("is_active") === "on",
    };

    if (editingUser) {
      payload.id = editingUser.id;
    }

    saveUserMutation.mutate(payload);
  };

  const togglePermission = (catId: string, action: ActionKey, checked: boolean) => {
    setMatrixPerms(prev => ({
      ...prev,
      [catId]: {
        ...(prev[catId] || { view: false, create: false, modify: false, delete: false, approve: false }),
        [action]: checked
      }
    }));
  };

  const getInitialsColor = (name: string) => {
    const colors = [
      "bg-orange-100 text-orange-700 dark:bg-orange-950/35 dark:text-orange-300",
      "bg-sky-100 text-sky-700 dark:bg-sky-950/35 dark:text-sky-300",
      "bg-rose-100 text-rose-700 dark:bg-rose-950/35 dark:text-rose-300",
      "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/35 dark:text-indigo-300",
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/35 dark:text-emerald-300"
    ];
    let sum = 0;
    for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
    return colors[sum % colors.length];
  };

  return (
    <MainLayout>
      <div className="surface w-full">


        {/* ── Page Header ─────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Users & Roles</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage roles, users, and reporting structure. Roles define permissions, which users inherit.
            </p>
          </div>
          {/* Action Buttons */}
          <div className="flex items-center gap-3 shrink-0">
            {tab === "roles" && (
              <Button
                onClick={() => { setEditingRole(null); setIsPreviewRole(false); setIsRoleModalOpen(true); }}
                className="h-10 px-5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-sm rounded-xl shadow-sm shadow-blue-200 dark:shadow-none flex items-center gap-2 transition-all"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Add Role</span>
              </Button>
            )}
            {tab === "users" && (
              <Button
                onClick={() => { setEditingUser(null); setIsPreviewMode(false); setIsUserModalOpen(true); }}
                className="h-10 px-5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-sm rounded-xl shadow-sm shadow-blue-200 dark:shadow-none flex items-center gap-2 transition-all"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Add User</span>
              </Button>
            )}
          </div>
        </div>

        {/* ── Tab Navigation + Search ──────────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">

          {/* Pill-style segmented toggle */}
          <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800/60 rounded-xl p-1 gap-1">
            <button
              onClick={() => { setTab("roles"); setSearchQuery(""); }}
              className={`relative flex items-center gap-2.5 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${tab === "roles"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm shadow-slate-200 dark:shadow-slate-950"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                }`}
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Roles</span>
              <span className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center transition-colors ${tab === "roles"
                ? "bg-blue-600 text-white"
                : "bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400"
                }`}>
                {siteRoles.length}
              </span>
            </button>

            <button
              onClick={() => { setTab("users"); setSearchQuery(""); }}
              className={`relative flex items-center gap-2.5 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${tab === "users"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm shadow-slate-200 dark:shadow-slate-950"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                }`}
            >
              <Users className="h-4 w-4 shrink-0" />
              <span>Users</span>
              <span className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center transition-colors ${tab === "users"
                ? "bg-blue-600 text-white"
                : "bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400"
                }`}>
                {siteUsers.length}
              </span>
            </button>

            {user?.role !== 'admin' && (
              <button
                onClick={() => { setTab("pending"); setSearchQuery(""); }}
                className={`relative flex items-center gap-2.5 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${tab === "pending"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm shadow-slate-200 dark:shadow-slate-950"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  }`}
              >
                <UserCircle2 className="h-4 w-4 shrink-0" />
                <span>Pending</span>
                {pendingUsers.length > 0 && (
                  <span className="min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center bg-red-500 text-white">
                    {pendingUsers.length}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Search */}
          {(tab === "roles" || tab === "users") && (
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={tab === "roles" ? "Search roles..." : "Search users..."}
                  className="pl-10 h-10 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-sm rounded-xl"
                />
              </div>
              <Button variant="outline" className="h-10 px-4 rounded-xl text-sm" onClick={handleClearFilters}>
                Clear Filters
              </Button>
            </div>
          )}
        </div>


        {/* Tab contents */}

        {/* Roles Tab */}
        {tab === "roles" && (
          <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900 overflow-hidden rounded-xl">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
                      <th className="px-5 py-3.5">Role</th>
                      <th className="px-5 py-3.5">Department</th>
                      <th className="px-5 py-3.5">Access Scope</th>
                      <th className="px-5 py-3.5 text-center">Can Approve</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                    {filteredRoles.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-8 text-muted-foreground font-normal">
                          No roles found.
                        </td>
                      </tr>
                    ) : (
                      rolesToDisplay.map((role: any) => {
                        const dept = departments.find(d => String(d.id) === String(role.department_id));
                        return (
                          <tr key={role.id} className="hover:bg-slate-50/30 dark:hover:bg-slate-850/10 transition-colors">
                            <td className="px-5 py-4">
                              <div className="flex flex-col">
                                <span className="font-bold text-slate-900 dark:text-slate-100">{role.role_name}</span>
                                <span className="text-[10px] text-muted-foreground mt-0.5 uppercase tracking-wider">{role.role_code || "N/A"}</span>
                              </div>
                            </td>
                            <td className="px-5 py-4 text-slate-600 dark:text-slate-400">
                              {dept ? dept.name : "-"}
                            </td>
                            <td className="px-5 py-4">
                              {role.access_level ? (
                                <Badge className="bg-blue-50 text-blue-700 border border-blue-150 dark:bg-blue-950/20 dark:text-blue-300 dark:border-blue-900/30 text-[10px] font-bold">
                                  {role.access_level}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">-</span>
                              )}
                            </td>
                            <td className="px-5 py-4 text-center">
                              <Switch
                                checked={!!role.can_approve_po}
                                onCheckedChange={(val) => saveRoleMutation.mutate({ ...role, can_approve_po: val, can_create_po: val })}
                              />
                            </td>
                            <td className="px-5 py-4">
                              <Badge className={`${role.status === "Active" ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-300 dark:border-emerald-900/30" : "bg-slate-100 text-slate-500"} text-[10px] font-bold`}>
                                ● {role.status || "Active"}
                              </Badge>
                            </td>
                            <td className="px-5 py-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => { setEditingRole(role); setIsPreviewRole(true); setIsRoleModalOpen(true); }}
                                  className="h-8 w-8 p-0 text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:hover:text-slate-200 rounded-lg transition-colors"
                                  title="View Role Details"
                                  aria-label="View Role"
                                >
                                  <Eye className="h-4 w-4 text-slate-500" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => { setEditingRole(role); setIsPreviewRole(false); setIsRoleModalOpen(true); }}
                                  className="h-8 w-8 p-0 text-blue-600 hover:text-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/20 rounded-lg transition-colors"
                                  title="Edit Role"
                                  aria-label="Edit Role"
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    if (window.confirm("Are you sure you want to delete this role?")) {
                                      deleteRoleMutation.mutate(role.id);
                                    }
                                  }}
                                  className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg transition-colors"
                                  title="Delete Role"
                                  aria-label="Delete Role"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {filteredRoles.length > PAGE_SIZE && (
                <div className="p-4 border-t border-slate-200 dark:border-slate-800">
                  <DataTablePagination
                    currentPage={safeRolePage}
                    totalPages={totalRolePages}
                    onPageChange={setRolePage}
                    onNextPage={() => setRolePage((p) => Math.min(totalRolePages, p + 1))}
                    onPrevPage={() => setRolePage((p) => Math.max(1, p - 1))}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Users Tab */}
        {tab === "users" && (
          <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900 overflow-hidden rounded-xl">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
                      <th className="pl-16 pr-5 py-3.5">User</th>
                      <th className="px-5 py-3.5">Department</th>
                      <th className="px-5 py-3.5">Role</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-8 text-muted-foreground font-normal">
                          No users found matching search.
                        </td>
                      </tr>
                    ) : (
                      usersToDisplay.map((user: any) => {
                        const deptId = user.profile?.department;
                        const dept = departments.find(d => String(d.id) === String(deptId));
                        const initials = user.name
                          ? user.name.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)
                          : "U";
                        const employeeId = user.profile?.employee_id || `USR${String(user.id).slice(0, 4).toUpperCase()}`;

                        return (
                          <tr key={user.id} className="hover:bg-slate-50/30 dark:hover:bg-slate-850/10 transition-colors">
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs ${getInitialsColor(user.name || "")}`}>
                                  {initials}
                                </div>
                                <div className="flex flex-col">
                                  <span className="font-bold text-slate-900 dark:text-slate-100">{user.name}</span>
                                  <span className="text-[10px] text-muted-foreground mt-0.5">
                                    {employeeId} | {user.email}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-4 text-slate-600 dark:text-slate-400">
                              {dept ? dept.name : "-"}
                            </td>
                            <td className="px-5 py-4 text-slate-700 dark:text-slate-300 font-semibold">
                              {user.role ? user.role : "-"}
                            </td>
                            <td className="px-5 py-4">
                              <Badge className={`${user.is_active ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-300 dark:border-emerald-900/30" : "bg-slate-100 text-slate-500"} text-[10px] font-bold`}>
                                ● {user.is_active ? "Active" : "Inactive"}
                              </Badge>
                            </td>
                            <td className="px-5 py-4 text-left">
                              <div className="flex items-center justify-start gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => { setEditingUser(user); setIsPreviewMode(true); setIsUserModalOpen(true); }}
                                  className="h-8 w-8 p-0 text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:hover:text-slate-200 rounded-lg transition-colors"
                                  title="View User Details"
                                  aria-label="View User Details"
                                >
                                  <Eye className="h-4 w-4 text-slate-500" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => { setEditingUser(user); setIsPreviewMode(false); setIsUserModalOpen(true); }}
                                  className="h-8 w-8 p-0 text-blue-600 hover:text-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/20 rounded-lg transition-colors"
                                  title="Edit User"
                                  aria-label="Edit User"
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedPasswordUser(user);
                                    setNewPassword("");
                                    setConfirmPassword("");
                                    setIsPasswordModalOpen(true);
                                  }}
                                  className="h-8 w-8 p-0 text-amber-600 hover:text-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/20 rounded-lg transition-colors"
                                  title="Change Password"
                                  aria-label="Change Password"
                                >
                                  <KeyRound className="h-4 w-4 text-amber-600" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={isSendingCredentials === user.id}
                                  onClick={() => handleSendCredentials(user)}
                                  className="h-8 w-8 p-0 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 rounded-lg transition-colors disabled:opacity-50"
                                  title={isSendingCredentials === user.id ? "Sending credentials..." : "Send Credentials to Authorized Email"}
                                  aria-label="Send Credentials"
                                >
                                  <Mail className="h-4 w-4 text-emerald-600" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    if (window.confirm("Are you sure you want to remove this user?")) {
                                      deleteUserMutation.mutate(user.id);
                                    }
                                  }}
                                  className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg transition-colors"
                                  title="Delete User"
                                  aria-label="Delete User"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {filteredUsers.length > PAGE_SIZE && (
                <div className="p-4 border-t border-slate-200 dark:border-slate-800">
                  <DataTablePagination
                    currentPage={safeUserPage}
                    totalPages={totalUserPages}
                    onPageChange={setUserPage}
                    onNextPage={() => setUserPage((p) => Math.min(totalUserPages, p + 1))}
                    onPrevPage={() => setUserPage((p) => Math.max(1, p - 1))}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Pending Tab */}
        {tab === "pending" && (
          <div>
            <div className="mb-6">
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">Pending Registrations</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Review and approve or reject sign-ups and feature requests.
              </p>
            </div>

            <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900 overflow-hidden rounded-xl">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
                        <th className="px-5 py-3.5">Name</th>
                        <th className="px-5 py-3.5">Email</th>
                        <th className="px-5 py-3.5">Role Request</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                      {pendingUsers.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="text-center py-8 text-muted-foreground font-normal">
                            No pending registrations found.
                          </td>
                        </tr>
                      ) : (
                        pendingUsers.map((pUser: any) => (
                          <tr key={pUser.id} className="hover:bg-slate-50/30 dark:hover:bg-slate-850/10 transition-colors">
                            <td className="px-5 py-4 font-bold text-slate-850 dark:text-slate-200">
                              {pUser.name}
                            </td>
                            <td className="px-5 py-4 text-slate-600 dark:text-slate-400">
                              {pUser.email}
                            </td>
                            <td className="px-5 py-4 text-indigo-600 dark:text-indigo-400 font-bold uppercase">
                              {pUser.role}
                            </td>
                            <td className="px-5 py-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <Button
                                  onClick={() => approveUserMutation.mutate(pUser.id)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white h-7 text-[10px] font-semibold rounded-md px-3"
                                >
                                  <Check className="mr-1 h-3.5 w-3.5" /> Approve
                                </Button>
                                <Button
                                  onClick={() => {
                                    if (window.confirm("Are you sure you want to reject and delete this registration?")) {
                                      rejectUserMutation.mutate(pUser.id);
                                    }
                                  }}
                                  variant="outline"
                                  className="h-7 text-[10px] font-semibold text-red-500 hover:text-red-750 border-red-200 rounded-md px-3 bg-white"
                                >
                                  <X className="mr-1 h-3.5 w-3.5" /> Reject
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Dialog for New / Edit Role */}
        <Dialog open={isRoleModalOpen} onOpenChange={setIsRoleModalOpen}>
          <DialogContent className="max-w-lg max-h-[88vh] overflow-y-auto bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900 dark:text-white">
                {isPreviewRole ? "View Role Details" : editingRole ? "Edit Role" : "New Role"}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {isPreviewRole ? "Detailed overview of role configuration and privileges." : "Please review and complete the details below."}
              </DialogDescription>
              {!isPreviewRole && (
                <p className="text-[10px] text-muted-foreground leading-normal">
                  Fields are linked to keep your hierarchy consistent.
                </p>
              )}
            </DialogHeader>
            <form key={editingRole ? editingRole.id : 'new'} onSubmit={handleRoleSubmit} className="space-y-4">
              <input type="hidden" name="can_manage_users" value={canManageUsers ? "on" : "off"} />
              <input type="hidden" name="can_approve" value={canApprove ? "on" : "off"} />
              <input type="hidden" name="cross_dept_access" value={crossDeptAccess ? "on" : "off"} />

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 tracking-wider">Role Configuration</h4>
                  <span className="text-[10px] text-muted-foreground font-medium">Core Hierarchy</span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Role Name *</Label>
                    <Input name="role_name" defaultValue={editingRole?.role_name || ""} placeholder="e.g. Site Manager" required disabled={isPreviewRole} className="text-xs bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 rounded-lg disabled:opacity-75 disabled:cursor-not-allowed" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Role Code *</Label>
                    <Input name="role_code" defaultValue={editingRole?.role_code || ""} placeholder="SITE_MGR" required disabled={isPreviewRole} className="text-xs bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 rounded-lg disabled:opacity-75 disabled:cursor-not-allowed uppercase" />
                  </div>

                  {user?.role === 'super_admin' ? (
                    <>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Organization</Label>
                        <select 
                          name="organization_id" 
                          value={roleOrgId} 
                          onChange={(e) => setRoleOrgId(e.target.value)}
                          disabled={isPreviewRole} 
                          className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1 text-xs outline-none text-slate-800 dark:text-slate-200 disabled:opacity-75 disabled:cursor-not-allowed transition-colors focus:border-primary truncate"
                        >
                          <option value="">All Organizations (Global)</option>
                          {organizations.map((o: any) => (
                            <option key={o.id} value={String(o.id)}>{o.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Site</Label>
                        <select 
                          name="site_id" 
                          defaultValue={editingRole?.site_id || ""} 
                          disabled={isPreviewRole} 
                          className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1 text-xs outline-none text-slate-800 dark:text-slate-200 disabled:opacity-75 disabled:cursor-not-allowed transition-colors focus:border-primary truncate"
                        >
                          <option value="">All Sites (Global)</option>
                          {sites
                            .filter((s: any) => !roleOrgId || String(s.organization) === String(roleOrgId))
                            .map((s: any) => (
                              <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                        </select>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Organization</Label>
                        <input type="hidden" name="organization_id" value={user?.profile?.organization_id || user?.organization_id || ""} />
                        <Input 
                          value={user?.profile?.organization_name || user?.organization_name || "Assigned Organization"} 
                          disabled 
                          className="text-xs bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 rounded-lg text-slate-600 dark:text-slate-300 font-medium cursor-not-allowed" 
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Site</Label>
                        <input type="hidden" name="site_id" value={user?.profile?.site_id || user?.site_id || ""} />
                        <Input 
                          value={user?.profile?.site_name || user?.site_name || "Assigned Site"} 
                          disabled 
                          className="text-xs bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 rounded-lg text-slate-600 dark:text-slate-300 font-medium cursor-not-allowed" 
                        />
                      </div>
                    </>
                  )}

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Department</Label>
                    <select name="department" defaultValue={editingRole?.department_id || ""} disabled={isPreviewRole} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1 text-xs outline-none text-slate-800 dark:text-slate-200 disabled:opacity-75 disabled:cursor-not-allowed transition-colors focus:border-primary">
                      <option value="">Select...</option>
                      {siteDepts.map((d: any) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Access Scope</Label>
                    <select name="access_level" defaultValue={editingRole?.access_level || ""} disabled={isPreviewRole} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1 text-xs outline-none text-slate-800 dark:text-slate-200 disabled:opacity-75 disabled:cursor-not-allowed transition-colors focus:border-primary">
                      <option value="">Select...</option>
                      <option value="Site">Site</option>
                      <option value="Region">Region</option>
                      <option value="Corporate">Corporate</option>
                      <option value="Self">Self</option>
                    </select>
                  </div>

                  <div className="col-span-2 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Dashboard Layout View</Label>
                      <span className="text-[10px] text-muted-foreground">Default module experience</span>
                    </div>
                    <select name="dashboard_type" defaultValue={editingRole?.dashboard_type || ""} disabled={isPreviewRole} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1 text-xs outline-none text-slate-800 dark:text-slate-200 disabled:opacity-75 disabled:cursor-not-allowed transition-colors focus:border-primary">
                      <option value="Default">Default View</option>
                      <option value="Admin">Administrator Dashboard</option>
                      <option value="Executive">Executive Leadership</option>
                      <option value="Field">Field Operations</option>
                      <option value="Vendor">Vendor Dashboard</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 tracking-wider">Role Privileges & Permissions</h4>
                  <span className="text-[10px] text-muted-foreground font-medium">Operational Rights</span>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden shadow-sm">
                  <div className="p-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors">
                    <div className="space-y-0.5 pr-2">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">User Management</p>
                      <p className="text-[11px] text-muted-foreground leading-normal">
                        Create, modify, and assign enterprise accounts and employee roles
                      </p>
                    </div>
                    <Switch checked={canManageUsers} onCheckedChange={setCanManageUsers} disabled={isPreviewRole} />
                  </div>

                  <div className="p-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors">
                    <div className="space-y-0.5 pr-2">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Workflow Approvals</p>
                      <p className="text-[11px] text-muted-foreground leading-normal">
                        Authorize this role to approve purchase requisitions, orders, and tenders
                      </p>
                    </div>
                    <Switch checked={canApprove} onCheckedChange={setCanApprove} disabled={isPreviewRole} />
                  </div>

                  <div className="p-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors">
                    <div className="space-y-0.5 pr-2">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Cross-Department Access</p>
                      <p className="text-[11px] text-muted-foreground leading-normal">
                        Allow inspecting and processing documents beyond assigned department
                      </p>
                    </div>
                    <Switch checked={crossDeptAccess} onCheckedChange={setCrossDeptAccess} disabled={isPreviewRole} />
                  </div>
                </div>
              </div>

              <DialogFooter className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" variant="ghost" onClick={() => setIsRoleModalOpen(false)} className="text-xs hover:bg-slate-50 rounded-lg">
                  {isPreviewRole ? "Close" : "Cancel"}
                </Button>
                {!isPreviewRole && (
                  <Button type="submit" className="bg-blue-600 hover:bg-blue-750 text-white text-xs font-semibold rounded-lg">
                    {saveRoleMutation.isPending ? "Saving..." : "Save Role"}
                  </Button>
                )}
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Dialog for New / Edit User */}
        <Dialog open={isUserModalOpen} onOpenChange={setIsUserModalOpen}>
          <DialogContent className="max-w-lg max-h-[88vh] overflow-y-auto bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900 dark:text-white">
                {isPreviewMode ? "View User Details" : editingUser ? "Edit User" : "New User"}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {isPreviewMode ? "Detailed overview of user credentials and profile assignments." : "Please review and complete the details below."}
              </DialogDescription>
              {!isPreviewMode && (
                <p className="text-[10px] text-muted-foreground leading-normal">
                  Fields are linked to keep your hierarchy consistent.
                </p>
              )}
            </DialogHeader>
            <form key={editingUser ? editingUser.id : 'new'} onSubmit={handleUserSubmit} className="space-y-5">

              {/* Section 1: Personal Information */}
              <div className="space-y-3">
                <h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Personal Information</h4>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-550 dark:text-slate-400">Full Name *</Label>
                    <Input name="name" defaultValue={editingUser?.name || ""} placeholder="e.g. Aarav Mehta" required disabled={isPreviewMode} className="text-xs bg-slate-50 border-slate-200 rounded-lg disabled:opacity-75 disabled:cursor-not-allowed" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-550 dark:text-slate-400">Employee ID *</Label>
                    <Input
                      name="employee_id"
                      key={generatedEmpId}
                      defaultValue={generatedEmpId}
                      placeholder="EMP001"
                      required
                      disabled={isPreviewMode}
                      className="text-xs bg-slate-50 border-slate-200 rounded-lg disabled:opacity-75 disabled:cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-550 dark:text-slate-400">Email *</Label>
                    <Input name="email" type="email" defaultValue={editingUser?.email || ""} placeholder="user@logicon.io" required disabled={isPreviewMode} className="text-xs bg-slate-50 border-slate-200 rounded-lg disabled:opacity-75 disabled:cursor-not-allowed" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-550 dark:text-slate-400">Mobile</Label>
                    <Input name="mobile" defaultValue={editingUser?.profile?.phone_number || ""} placeholder="+91 98100 00000" disabled={isPreviewMode} className="text-xs bg-slate-50 border-slate-200 rounded-lg disabled:opacity-75 disabled:cursor-not-allowed" />
                  </div>
                </div>
              </div>

              {/* Section 2: Organizational Assignment */}
              <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Organizational Assignment</h4>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-550 dark:text-slate-400">Department</Label>
                    <select name="department" defaultValue={editingUser?.profile?.department || ""} disabled={isPreviewMode} className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 px-3 py-1 text-xs outline-none font-medium text-slate-700 disabled:opacity-75 disabled:cursor-not-allowed">
                      <option value="">Select...</option>
                      {siteDepts.map((d: any) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-550 dark:text-slate-400">Designation *</Label>
                    <Input name="designation" defaultValue={editingUser?.profile?.designation || ""} placeholder="Designation Name" required disabled={isPreviewMode} className="text-xs bg-slate-50 border-slate-200 rounded-lg disabled:opacity-75 disabled:cursor-not-allowed" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-550 dark:text-slate-400">Role</Label>
                    <select name="role" defaultValue={editingUser?.role || ""} disabled={isPreviewMode} className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 px-3 py-1 text-xs outline-none font-medium text-slate-700 disabled:opacity-75 disabled:cursor-not-allowed">
                      <option value="">Select...</option>
                      {filteredRoles.map((r: any) => (
                        <option key={r.id} value={r.role_name}>{r.role_name}</option>
                      ))}
                    </select>
                  </div>
                  {user?.role === 'super_admin' ? (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-550 dark:text-slate-400">Site / Organization</Label>
                      <select name="site" defaultValue={editingUser?.profile?.site || ""} disabled={isPreviewMode} className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 px-3 py-1 text-xs outline-none font-medium text-slate-700 disabled:opacity-75 disabled:cursor-not-allowed">
                        <option value="">Select...</option>
                        {sites.map((s: any) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-550 dark:text-slate-400">Site / Organization</Label>
                      <input type="hidden" name="site" value={user?.profile?.site_id || user?.site_id || ""} />
                      <input type="hidden" name="organization" value={user?.profile?.organization_id || user?.organization_id || ""} />
                      <Input 
                        value={`${user?.profile?.site_name || user?.site_name || "Assigned Site"} (${user?.profile?.organization_name || user?.organization_name || "Organization"})`} 
                        disabled 
                        className="text-xs bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 rounded-lg text-slate-600 dark:text-slate-300 font-medium cursor-not-allowed" 
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-550 dark:text-slate-400">Reporting Manager</Label>
                    <select name="reporting_manager" defaultValue={editingUser?.profile?.reporting_manager || ""} disabled={isPreviewMode} className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 px-3 py-1 text-xs outline-none font-medium text-slate-700 disabled:opacity-75 disabled:cursor-not-allowed">
                      <option value="">Select...</option>
                      {filteredUsers.filter(u => u.id !== editingUser?.id).map((u: any) => (
                        <option key={u.id} value={u.id}>{u.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 3: Account Status & Security */}
              <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 tracking-wider">Account Status & Access</h4>
                  <span className="text-[10px] text-muted-foreground font-medium">Security Controls</span>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-3.5 flex items-center justify-between gap-4 shadow-sm">
                  <div className="space-y-0.5 pr-2">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Active Account Status</p>
                    <p className="text-[11px] text-muted-foreground leading-normal">
                      Permit this employee to authenticate and access assigned modules
                    </p>
                  </div>
                  <Switch name="is_active" defaultChecked={editingUser ? !!editingUser.is_active : true} disabled={isPreviewMode} />
                </div>
              </div>

              <DialogFooter className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" variant="ghost" onClick={() => setIsUserModalOpen(false)} className="text-xs hover:bg-slate-50 rounded-lg">
                  {isPreviewMode ? "Close" : "Cancel"}
                </Button>
                {!isPreviewMode && (
                  <Button type="submit" className="bg-blue-600 hover:bg-blue-755 text-white text-xs font-semibold rounded-lg">
                    {saveUserMutation.isPending ? "Saving..." : "Save User"}
                  </Button>
                )}
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Dialog for Change Password */}
        <Dialog open={isPasswordModalOpen} onOpenChange={setIsPasswordModalOpen}>
          <DialogContent className="max-w-md bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-amber-50 dark:bg-amber-950/30 flex items-center justify-center text-amber-600">
                  <KeyRound className="h-4 w-4" />
                </div>
                Change Password
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground pt-1">
                Set a secure password for <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedPasswordUser?.name}</span> ({selectedPasswordUser?.email})
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handlePasswordSubmit} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">New Password *</Label>
                  <button
                    type="button"
                    onClick={generateRandomPassword}
                    className="text-[11px] text-blue-600 hover:text-blue-700 hover:underline font-semibold"
                  >
                    Generate Strong Password
                  </button>
                </div>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter at least 6 characters"
                    required
                    minLength={6}
                    className="text-xs bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-lg pr-9 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                    tabIndex={-1}
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Confirm Password *</Label>
                <Input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  required
                  minLength={6}
                  className="text-xs bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-lg font-mono"
                />
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                <div className="space-y-0.5 pr-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Email credentials to user</p>
                  <p className="text-[11px] text-muted-foreground">Send updated credentials to {selectedPasswordUser?.email}</p>
                </div>
                <Switch
                  checked={sendCredsOnPasswordChange}
                  onCheckedChange={setSendCredsOnPasswordChange}
                />
              </div>

              <DialogFooter className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="text-xs hover:bg-slate-50 rounded-lg"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isChangingPassword}
                  className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {isChangingPassword ? "Updating..." : "Update Password"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

      </div>
    </MainLayout>
  );
}
