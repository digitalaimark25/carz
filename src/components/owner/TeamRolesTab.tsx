import { useMemo, useState } from 'react';
import {
  Car,
  CheckCircle2,
  Coffee,
  Eye,
  Loader2,
  Lock,
  Phone,
  Search,
  ShieldCheck,
  User,
  UserCog,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { BilingualLabel } from '../BilingualLabel';
import { STAFF_SUBROLE_META } from '../../hooks/usePayroll';
import {
  assignUserRole,
  DEFAULT_SUB_OWNER_PERMISSIONS,
  SUB_OWNER_PERMISSION_META,
  type AssignableRole,
  type ManagedUser,
} from '../../hooks/useTeamRoles';
import { formatPhoneDisplay } from '../../lib/phoneAuth';
import type {
  BilingualMessage,
  StaffSubRole,
  SubOwnerPermissions,
  UserRole,
} from '../../types';

interface TeamRolesTabProps {
  users: ManagedUser[];
  washStaff: ManagedUser[];
  cafeStaff: ManagedUser[];
  subOwners: ManagedUser[];
  loading: boolean;
}

const ROLE_BADGE_META: Record<
  UserRole,
  { ar: string; en: string; className: string }
> = {
  owner: {
    ar: 'مالك',
    en: 'Owner',
    className: 'bg-[#DC2626]/20 border-[#DC2626]/50 text-red-300',
  },
  sub_owner: {
    ar: 'شريك / متابع مالي',
    en: 'Sub-Owner',
    className: 'bg-purple-500/20 border-purple-400/50 text-purple-200',
  },
  staff: {
    ar: 'موظف مغسلة',
    en: 'Wash Staff',
    className: 'bg-[#38BDF8]/15 border-[#38BDF8]/45 text-[#38BDF8]',
  },
  admin: {
    ar: 'موظف مغسلة',
    en: 'Wash Staff',
    className: 'bg-[#38BDF8]/15 border-[#38BDF8]/45 text-[#38BDF8]',
  },
  cafe_staff: {
    ar: 'موظف كافيه',
    en: 'Cafe Staff',
    className: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
  },
  customer: {
    ar: 'عميل',
    en: 'Customer',
    className: 'bg-[#1E293B] border-[#334155] text-[#CBD5E1]',
  },
};

const ASSIGNABLE_ROLE_OPTIONS: Array<{
  id: AssignableRole;
  ar: string;
  en: string;
  icon: typeof Car;
  activeClass: string;
}> = [
  {
    id: 'staff',
    ar: 'موظف مغسلة',
    en: 'Car Wash Staff',
    icon: Car,
    activeClass: 'bg-[#38BDF8]/18 border-[#38BDF8] text-[#38BDF8]',
  },
  {
    id: 'cafe_staff',
    ar: 'موظف كافيه',
    en: 'Cafe Staff',
    icon: Coffee,
    activeClass: 'bg-amber-500/20 border-amber-400 text-amber-200',
  },
  {
    id: 'sub_owner',
    ar: 'شريك / متابع مالي',
    en: 'Sub-Owner (Read-Only)',
    icon: Eye,
    activeClass: 'bg-purple-500/20 border-purple-400 text-purple-200',
  },
  {
    id: 'customer',
    ar: 'عميل عادي (إلغاء الصلاحية)',
    en: 'Customer (Revoke Access)',
    icon: User,
    activeClass: 'bg-[#DC2626]/15 border-[#DC2626]/70 text-red-300',
  },
];

const STAFF_SUBROLE_OPTIONS: StaffSubRole[] = ['manager', 'receptionist', 'washing_staff'];

export function TeamRolesTab({
  users,
  washStaff,
  cafeStaff,
  subOwners,
  loading,
}: TeamRolesTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [draftRole, setDraftRole] = useState<AssignableRole>('staff');
  const [draftSubRole, setDraftSubRole] = useState<StaffSubRole>('washing_staff');
  const [draftSubOwnerPerms, setDraftSubOwnerPerms] = useState<SubOwnerPermissions>({
    ...DEFAULT_SUB_OWNER_PERMISSIONS,
  });
  const [rosterFilter, setRosterFilter] = useState<
    'all' | 'staff' | 'cafe_staff' | 'sub_owner'
  >('all');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    msg: BilingualMessage;
  } | null>(null);

  const selectedUser = useMemo(
    () => users.find((u) => u.docId === selectedUserId) ?? null,
    [users, selectedUserId]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const digitsOnly = q.replace(/\D/g, '');
    return users
      .filter((u) => {
        const nameMatch = u.fullName.toLowerCase().includes(q);
        const phoneRawMatch = u.phone.toLowerCase().includes(q);
        const phoneDigitsMatch =
          digitsOnly.length > 0 && u.phone.replace(/\D/g, '').includes(digitsOnly);
        return nameMatch || phoneRawMatch || phoneDigitsMatch;
      })
      .slice(0, 12);
  }, [users, searchQuery]);

  const handleSelectUser = (user: ManagedUser) => {
    if (user.role === 'owner') return;
    setSelectedUserId(user.docId);
    setDraftRole(
      user.role === 'sub_owner'
        ? 'sub_owner'
        : user.role === 'cafe_staff'
          ? 'cafe_staff'
          : user.role === 'staff' || user.role === 'admin'
            ? 'staff'
            : 'staff'
    );
    setDraftSubRole(user.staffSubRole ?? 'washing_staff');
    setDraftSubOwnerPerms(
      user.subOwnerPermissions
        ? { ...user.subOwnerPermissions }
        : { ...DEFAULT_SUB_OWNER_PERMISSIONS }
    );
    setFeedback(null);
  };

  const toggleSubOwnerPerm = (key: keyof SubOwnerPermissions) => {
    setDraftSubOwnerPerms((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleConfirmAssign = async () => {
    if (!selectedUser || selectedUser.role === 'owner') return;
    setSaving(true);
    setFeedback(null);
    try {
      await assignUserRole(selectedUser, draftRole, draftSubRole, draftSubOwnerPerms);
      const roleLabel =
        draftRole === 'staff'
          ? STAFF_SUBROLE_META[draftSubRole]
          : ROLE_BADGE_META[draftRole];
      setFeedback({
        type: 'success',
        msg: {
          ar: `تم تحديث صلاحية "${selectedUser.fullName}" إلى ${roleLabel.ar} بنجاح`,
          en: `Updated ${selectedUser.fullName} to ${roleLabel.en}`,
        },
      });
      setSelectedUserId(null);
      setSearchQuery('');
    } catch (err) {
      console.error('[Carz Team] Assign role error:', err);
      setFeedback({
        type: 'error',
        msg: {
          ar: 'معرفناش نحدّث الصلاحية دلوقتي، جرب تاني',
          en: 'Could not update role — please try again',
        },
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickRevoke = async (member: ManagedUser) => {
    if (member.role === 'owner') return;
    setBusyId(member.docId);
    setFeedback(null);
    try {
      await assignUserRole(member, 'customer');
      setFeedback({
        type: 'success',
        msg: {
          ar: `تم إلغاء الصلاحية من "${member.fullName}"`,
          en: `Revoked access for ${member.fullName}`,
        },
      });
    } catch (err) {
      console.error('[Carz Team] Revoke role error:', err);
      setFeedback({
        type: 'error',
        msg: {
          ar: 'حصلت مشكلة أثناء إزالة الصلاحية',
          en: 'Could not revoke access — try again',
        },
      });
    } finally {
      setBusyId(null);
    }
  };

  const activeTeamCount = washStaff.length + cafeStaff.length + subOwners.length;

  return (
    <div className="flex flex-col gap-5">
      {/* Header + Active Team Summary */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[#38BDF8] flex items-center justify-center shrink-0">
            <UserCog className="w-5 h-5" />
          </div>
          <div>
            <BilingualLabel
              ar="إدارة الموظفين والصلاحيات"
              en="Team & Role Management"
              size="lg"
            />
            <p className="text-[12px] font-semibold text-[#94A3B8] mt-0.5">
              <span className="ltr-num font-extrabold text-[#38BDF8]">
                {washStaff.length}
              </span>{' '}
              مغسلة •{' '}
              <span className="ltr-num font-extrabold text-amber-300">
                {cafeStaff.length}
              </span>{' '}
              كافيه •{' '}
              <span className="ltr-num font-extrabold text-purple-300">
                {subOwners.length}
              </span>{' '}
              شركاء
            </p>
          </div>
        </div>
      </div>

      {/* Confirmation / Error Toast Banner */}
      {feedback && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-[#10221D] border-[#10B981]/55'
              : 'bg-[#DC2626]/12 border-[#DC2626]/50'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2
              className={`w-5 h-5 shrink-0 ${
                feedback.type === 'success' ? 'text-[#10B981]' : 'text-red-400'
              }`}
            />
            <BilingualLabel
              ar={feedback.msg.ar}
              en={feedback.msg.en}
              size="xs"
              arClassName={
                feedback.type === 'success' ? 'text-[#10B981]' : 'text-red-300'
              }
            />
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="text-[#94A3B8] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search Registered Users by Name or Phone */}
      <section className="carz-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5">
        <BilingualLabel
          ar="ابحث عن مستخدم لتعيين أو تغيير صلاحيته"
          en="Search Registered Users by Name or Phone"
          size="md"
        />

        <div className="relative">
          <Search className="w-4 h-4 text-[#94A3B8] absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
          <input
            id="team-user-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم أو رقم التليفون / Search by name or phone..."
            className="carz-input w-full rounded-xl pr-10 pl-10 py-3 text-[16px] font-semibold"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 -translate-y-1/2 left-3 text-[#94A3B8] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Live Search Results Dropdown / List */}
        {searchQuery.trim().length > 0 && (
          <div className="rounded-xl bg-[#0B0E14] border border-[#263042] divide-y divide-[#263042]/70 overflow-hidden">
            {searchResults.length === 0 ? (
              <div className="p-4 text-center text-[12.5px] text-[#94A3B8]">
                مفيش مستخدم مطابق لـ "{searchQuery}" • No matching user found
              </div>
            ) : (
              searchResults.map((u) => {
                const badge = ROLE_BADGE_META[u.role];
                const isOwnerAccount = u.role === 'owner';
                const isSelected = selectedUserId === u.docId;

                return (
                  <button
                    key={u.docId}
                    type="button"
                    disabled={isOwnerAccount}
                    onClick={() => handleSelectUser(u)}
                    className={`w-full px-3.5 py-3 text-start flex items-center justify-between gap-3 transition-colors ${
                      isOwnerAccount
                        ? 'opacity-70 cursor-not-allowed'
                        : isSelected
                          ? 'bg-[#38BDF8]/12 cursor-pointer'
                          : 'hover:bg-[#141923] cursor-pointer'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-extrabold text-white truncate">
                          {u.fullName}
                        </span>
                        {isOwnerAccount && (
                          <Lock className="w-3.5 h-3.5 text-red-400 shrink-0" />
                        )}
                      </div>
                      <span className="ltr-num text-[12px] text-[#94A3B8] inline-flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3" />
                        {formatPhoneDisplay(u.phone)}
                      </span>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-1 text-[10.5px] font-extrabold ${badge.className}`}
                    >
                      {badge.ar} • {badge.en}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* Selected User Role Assignment Panel */}
        {selectedUser && selectedUser.role !== 'owner' && (
          <div
            id="team-role-assign-panel"
            className="rounded-2xl bg-[#0E131C] border border-[#38BDF8]/50 p-4 flex flex-col gap-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <BilingualLabel
                  ar={`تعيين صلاحية لـ ${selectedUser.fullName}`}
                  en={`Assign Role for ${formatPhoneDisplay(selectedUser.phone)}`}
                  size="sm"
                  arClassName="text-[#38BDF8]"
                />
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                aria-label="Close role assignment panel"
                className="w-8 h-8 rounded-lg bg-[#141923] border border-[#263042] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ASSIGNABLE_ROLE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = draftRole === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraftRole(opt.id)}
                    className={`rounded-xl p-3 border text-start flex items-center gap-2.5 transition-all cursor-pointer ${
                      active
                        ? opt.activeClass
                        : 'bg-[#141923] border-[#263042] text-[#94A3B8] hover:border-[#36455E]'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <BilingualLabel
                      ar={opt.ar}
                      en={opt.en}
                      size="xs"
                      arClassName={active ? 'text-white' : 'text-[#E2E8F0]'}
                    />
                  </button>
                );
              })}
            </div>

            {/* 3-Tile Subcategory Selector for Car Wash Staff */}
            {draftRole === 'staff' && (
              <div className="flex flex-col gap-2 pt-1 border-t border-[#263042]">
                <BilingualLabel
                  ar="المسمى الوظيفي داخل المغسلة"
                  en="Wash Staff Job Title (Same Permissions)"
                  size="xs"
                />
                <div className="grid grid-cols-3 gap-2">
                  {STAFF_SUBROLE_OPTIONS.map((subKey) => {
                    const meta = STAFF_SUBROLE_META[subKey];
                    const selected = draftSubRole === subKey;
                    return (
                      <button
                        key={subKey}
                        id={`team-subrole-${subKey}`}
                        type="button"
                        onClick={() => setDraftSubRole(subKey)}
                        className={`rounded-xl py-2.5 px-2 border flex flex-col items-center justify-center transition-all cursor-pointer ${
                          selected
                            ? meta.badgeClass
                            : 'bg-[#141923] border-[#263042] text-[#94A3B8] hover:border-[#36455E]'
                        }`}
                      >
                        <BilingualLabel
                          ar={meta.ar}
                          en={meta.en}
                          size="xs"
                          align="center"
                          arClassName={selected ? 'text-white' : 'text-[#CBD5E1]'}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Granular View-Only Report Permissions for Sub-Owner / Partner */}
            {draftRole === 'sub_owner' && (
              <div className="flex flex-col gap-2.5 pt-2 border-t border-[#263042]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <BilingualLabel
                    ar="التقارير المسموح بالاطلاع عليها (داخل التطبيق فقط)"
                    en="Allowed In-App Reports (Read-Only — No Excel/PDF Export)"
                    size="xs"
                    arClassName="text-purple-200"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  {SUB_OWNER_PERMISSION_META.map((perm) => {
                    const enabled = draftSubOwnerPerms[perm.key];
                    return (
                      <div
                        key={perm.key}
                        className="rounded-xl bg-[#141923] border border-[#263042] px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <BilingualLabel ar={perm.ar} en={perm.en} size="xs" />
                        <button
                          id={`subowner-perm-${perm.key}`}
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          onClick={() => toggleSubOwnerPerm(perm.key)}
                          className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                            enabled ? 'bg-purple-500' : 'bg-[#263042]'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
                              enabled ? 'left-0.5' : 'left-5.5'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              id="team-confirm-assign-btn"
              type="button"
              disabled={saving}
              onClick={() => void handleConfirmAssign()}
              className="carz-btn-primary w-full rounded-xl py-3 px-4 flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-white" />
              )}
              <BilingualLabel
                ar="حفظ الصلاحية"
                en="Confirm & Assign Role"
                size="sm"
                enClassName="text-white/80"
              />
            </button>
          </div>
        )}
      </section>

      {/* Current Active Team & Partners Roster */}
      <section className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#38BDF8]" />
            <BilingualLabel
              ar={`فريق العمل والشركاء (${activeTeamCount})`}
              en="Active Team & Partners Roster"
              size="md"
            />
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', ar: `الكل (${activeTeamCount})` },
                { id: 'staff', ar: `المغسلة (${washStaff.length})` },
                { id: 'cafe_staff', ar: `الكافيه (${cafeStaff.length})` },
                { id: 'sub_owner', ar: `الشركاء (${subOwners.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRosterFilter(tab.id)}
                className={`rounded-xl px-3 py-1.5 text-[12px] font-bold border transition-colors cursor-pointer ${
                  rosterFilter === tab.id
                    ? 'bg-[#DC2626] border-[#DC2626] text-white'
                    : 'bg-[#141923] border-[#263042] text-[#94A3B8] hover:text-white'
                }`}
              >
                {tab.ar}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="carz-card rounded-2xl p-10 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
          </div>
        ) : activeTeamCount === 0 ? (
          <div className="carz-card rounded-2xl p-8 text-center flex flex-col items-center gap-2.5">
            <Users className="w-8 h-8 text-[#94A3B8]/50" />
            <BilingualLabel
              ar="لا يوجد موظفين أو شركاء معينين حالياً"
              en="No Staff or Partners Assigned Yet"
              size="sm"
              align="center"
            />
            <p className="text-[12px] text-[#94A3B8]">
              ابحث بالاسم أو رقم التليفون بالأعلى لتعيين موظفي المغسلة أو الكافيه أو الشركاء
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Car Wash Staff List */}
            {(rosterFilter === 'all' || rosterFilter === 'staff') && (
              <div className="carz-card rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#263042]">
                  <div className="flex items-center gap-2">
                    <Car className="w-4 h-4 text-[#38BDF8]" />
                    <BilingualLabel
                      ar="موظفي المغسلة"
                      en="Car Wash Staff (staff)"
                      size="sm"
                      arClassName="text-[#38BDF8]"
                    />
                  </div>
                  <span className="ltr-num text-[12px] font-black text-white">
                    {washStaff.length}
                  </span>
                </div>

                {washStaff.length === 0 ? (
                  <p className="text-[12px] text-[#94A3B8] py-2">
                    لا يوجد موظفي مغسلة حالياً
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {washStaff.map((member) => {
                      const isBusy = busyId === member.docId;
                      const subMeta =
                        STAFF_SUBROLE_META[member.staffSubRole ?? 'washing_staff'];
                      return (
                        <div
                          key={member.docId}
                          className="rounded-xl bg-[#0B0E14] border border-[#263042] p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[14px] font-extrabold text-white truncate">
                                {member.fullName}
                              </span>
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${subMeta.badgeClass}`}
                              >
                                {subMeta.ar} • {subMeta.en}
                              </span>
                            </div>
                            <span className="ltr-num text-[12px] text-[#94A3B8] inline-flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3" />
                              {formatPhoneDisplay(member.phone)}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSelectUser(member)}
                              className="rounded-lg bg-[#141923] border border-[#263042] hover:border-[#38BDF8]/60 text-[#38BDF8] px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"
                            >
                              تغيير
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleQuickRevoke(member)}
                              aria-label={`Revoke ${member.fullName}`}
                              title="إزالة الصلاحية / Remove Access"
                              className="w-8 h-8 rounded-lg bg-[#141923] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 flex items-center justify-center cursor-pointer"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <UserMinus className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Cafe Staff List */}
            {(rosterFilter === 'all' || rosterFilter === 'cafe_staff') && (
              <div className="carz-card rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#263042]">
                  <div className="flex items-center gap-2">
                    <Coffee className="w-4 h-4 text-amber-300" />
                    <BilingualLabel
                      ar="موظفي الكافيه"
                      en="Cafe Staff (cafe_staff)"
                      size="sm"
                      arClassName="text-amber-300"
                    />
                  </div>
                  <span className="ltr-num text-[12px] font-black text-white">
                    {cafeStaff.length}
                  </span>
                </div>

                {cafeStaff.length === 0 ? (
                  <p className="text-[12px] text-[#94A3B8] py-2">
                    لا يوجد موظفي كافيه حالياً
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {cafeStaff.map((member) => {
                      const isBusy = busyId === member.docId;
                      return (
                        <div
                          key={member.docId}
                          className="rounded-xl bg-[#0B0E14] border border-[#263042] p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="text-[14px] font-extrabold text-white block truncate">
                              {member.fullName}
                            </span>
                            <span className="ltr-num text-[12px] text-[#94A3B8] inline-flex items-center gap-1">
                              <Phone className="w-3 h-3" />
                              {formatPhoneDisplay(member.phone)}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSelectUser(member)}
                              className="rounded-lg bg-[#141923] border border-[#263042] hover:border-amber-400/60 text-amber-300 px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"
                            >
                              تغيير
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleQuickRevoke(member)}
                              aria-label={`Revoke ${member.fullName}`}
                              title="إزالة الصلاحية / Remove Access"
                              className="w-8 h-8 rounded-lg bg-[#141923] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 flex items-center justify-center cursor-pointer"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <UserMinus className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Sub-Owners / Partners List */}
            {(rosterFilter === 'all' || rosterFilter === 'sub_owner') && (
              <div className="carz-card rounded-2xl p-4 flex flex-col gap-3 md:col-span-2">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#263042]">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-purple-300" />
                    <BilingualLabel
                      ar="الشركاء والمتابعين الماليين"
                      en="Sub-Owners / Partners (Read-Only, No Export)"
                      size="sm"
                      arClassName="text-purple-200"
                    />
                  </div>
                  <span className="ltr-num text-[12px] font-black text-white">
                    {subOwners.length}
                  </span>
                </div>

                {subOwners.length === 0 ? (
                  <p className="text-[12px] text-[#94A3B8] py-2">
                    لا يوجد شركاء مسجلين حالياً — ابحث عن حساب الشريك بالأعلى واختر "شريك / متابع مالي"
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {subOwners.map((partner) => {
                      const isBusy = busyId === partner.docId;
                      const enabledPerms = SUB_OWNER_PERMISSION_META.filter(
                        (p) => partner.subOwnerPermissions?.[p.key]
                      );

                      return (
                        <div
                          key={partner.docId}
                          className="rounded-xl bg-[#0B0E14] border border-purple-500/35 p-3 flex flex-col gap-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[14px] font-extrabold text-white block truncate">
                                {partner.fullName}
                              </span>
                              <span className="ltr-num text-[12px] text-[#94A3B8] inline-flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                {formatPhoneDisplay(partner.phone)}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSelectUser(partner)}
                                className="rounded-lg bg-[#141923] border border-[#263042] hover:border-purple-400/60 text-purple-200 px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"
                              >
                                الصلاحيات
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleQuickRevoke(partner)}
                                aria-label={`Revoke ${partner.fullName}`}
                                title="إزالة الصلاحية / Remove Access"
                                className="w-8 h-8 rounded-lg bg-[#141923] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 flex items-center justify-center cursor-pointer"
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <UserMinus className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {enabledPerms.length === 0 ? (
                              <span className="text-[11px] text-[#94A3B8]">
                                لا توجد تقارير مفعلة
                              </span>
                            ) : (
                              enabledPerms.map((p) => (
                                <span
                                  key={p.key}
                                  className="rounded-md bg-purple-500/15 border border-purple-400/35 px-2 py-0.5 text-[10px] font-bold text-purple-200"
                                >
                                  {p.ar.split('(')[0].trim()}
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
