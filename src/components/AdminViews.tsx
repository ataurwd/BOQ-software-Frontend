import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Shield, Save, Ruler, Keyboard, CheckCircle2, Trash2, KeyRound } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { RoleDefinition } from '../utils/rbac';
import { DetailWorkspaceSkeleton, TableSkeleton } from './Skeleton';
import { STUDIO_MATRA_LOGO_DATA_URL } from '../assets/studioMatraLogo';
import { ALLOWED_LOGO_MIME_TYPES, getSafeLogoSrc, MAX_LOGO_FILE_BYTES } from '../utils/security';

/* -------------------------------------------------------------------------- */
/* 1. RECENT ACTIVITIES & AUDIT HISTORY                                       */
/* -------------------------------------------------------------------------- */
export const HistoryView: React.FC<{ mode: 'recent' | 'history' | 'audit' }> = ({ mode }) => {
  const [data, setData] = useState<{ activities: any[]; audits: any[] }>({ activities: [], audits: [] });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'activities' | 'audits'>(mode === 'recent' ? 'activities' : 'audits');

  useEffect(() => {
    setTab(mode === 'recent' ? 'activities' : 'audits');
  }, [mode]);

  useEffect(() => {
    setLoading(true);
    apiFetch('/api/history')
      .then((res) => setData({ activities: res.activities || [], audits: res.audits || [] }))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            {tab === 'activities' ? 'Recent Operational Activities' : 'Immutable Audit & Version History'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Chronological log of BOQ calculations, approvals, posted vouchers, and security events.
          </p>
        </div>
        <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
          <Link
            to="/activities"
            className={`px-3 py-1.5 font-medium ${tab === 'activities' ? 'bg-[#0F172A] text-white' : ''}`}
          >
            Activity Feed
          </Link>
          <Link
            to="/audit-logs"
            className={`px-3 py-1.5 font-medium ${tab === 'audits' ? 'bg-[#0F172A] text-white' : ''}`}
          >
            Security Audit Log
          </Link>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={4} />
      ) : tab === 'activities' ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {data.activities.map((a) => (
            <div key={a.id} className="p-4 flex items-start justify-between gap-4 text-xs">
              <div>
                <div className="font-semibold text-[#0F172A] dark:text-white">{a.title}</div>
                <div className="text-slate-500 mt-0.5">
                  {a.details}
                  {a.projectId && (
                    <>
                      {' · '}
                      <Link to={`/projects/${a.projectId}`} className="text-[#2563EB] hover:underline font-medium">
                        View Project
                      </Link>
                    </>
                  )}
                </div>
              </div>
              <div className="text-right shrink-0 text-slate-400">
                <div className="font-medium text-slate-600 dark:text-slate-300">{a.userName}</div>
                <div className="tabular-nums">{new Date(a.createdAt).toLocaleString('en-GB')}</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                <th className="py-3 px-4 font-semibold">Timestamp</th>
                <th className="py-3 px-4 font-semibold">User</th>
                <th className="py-3 px-4 font-semibold">Action</th>
                <th className="py-3 px-4 font-semibold">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.audits.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-4 tabular-nums text-slate-500">
                    {new Date(l.createdAt).toLocaleString('en-GB')}
                  </td>
                  <td className="py-2.5 px-4 font-medium">{l.userEmail}</td>
                  <td className="py-2.5 px-4 font-mono text-[#2563EB]">{l.action}</td>
                  <td className="py-2.5 px-4 text-slate-500">{l.entityType}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. USER & RBAC MANAGEMENT                                                  */
/* -------------------------------------------------------------------------- */
export const UsersView: React.FC = () => {
  const [members, setMembers] = useState<any[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    roleCode: '',
    department: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadMembers = async () => {
    try {
      const [rows, roleRows, inviteRows] = await Promise.all([
        apiFetch('/api/users'),
        apiFetch('/api/roles'),
        apiFetch('/api/users/invites').catch(() => []),
      ]);
      setMembers(rows || []);
      setRoles(roleRows || []);
      setInvites(inviteRows || []);
      setForm((prev) =>
        prev.roleCode || !roleRows?.length
          ? prev
          : { ...prev, roleCode: roleRows.find((r: any) => r.code === 'estimator')?.code || roleRows[0].code }
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await apiFetch('/api/users/invite', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setShowInvite(false);
      const defaultRole = roles.find((r) => r.code === 'estimator')?.code || roles[0]?.code || '';
      setForm({ fullName: '', email: '', roleCode: defaultRole, department: '' });
      setMsg('Invitation email dispatched. The user will join once they accept the link.');
      await loadMembers();
    } catch (e: any) {
      setErr(e.message || 'Failed to send invitation');
    }
  };

  const handleRevokeInvite = async (inviteId: string, email: string) => {
    if (!window.confirm(`Revoke pending invitation for "${email}"?`)) return;
    setErr('');
    try {
      await apiFetch(`/api/users/invites/${inviteId}`, { method: 'DELETE' });
      setMsg(`Revoked pending invitation for ${email}.`);
      await loadMembers();
    } catch (e: any) {
      setErr(e.message || 'Failed to revoke invitation');
    }
  };

  const handleRoleChange = async (membershipId: string, roleCode: string) => {
    setErr('');
    try {
      await apiFetch(`/api/users/${membershipId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ roleCode }),
      });
      await loadMembers();
    } catch (e: any) {
      setErr(e.message || 'Failed to update role');
    }
  };

  const handleDeleteMember = async (membershipId: string, fullName: string) => {
    if (!window.confirm(`Remove "${fullName}" from this company workspace?`)) return;
    setMsg('');
    setErr('');
    try {
      await apiFetch(`/api/users/${membershipId}`, { method: 'DELETE' });
      setMsg(`Removed ${fullName} from team roster.`);
      await loadMembers();
    } catch (e: any) {
      setErr(e.message || 'Failed to remove team member');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Team, Employees &amp; Role-Based Access Control
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {roles.length} security roles isolating confidential company margins, general ledger, and employee records.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowInvite(!showInvite)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Invite Employee</span>
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">{msg}</div>
      )}
      {err && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {err}
        </div>
      )}

      {showInvite && (
        <form
          onSubmit={handleInvite}
          className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
        >
          <input
            required
            placeholder="Full Name *"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <input
            type="email"
            required
            placeholder="Work Email *"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <select
            value={form.roleCode}
            onChange={(e) => setForm({ ...form, roleCode: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            {roles.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
          <input
            placeholder="Department"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <div className="md:col-span-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowInvite(false)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold">
              Send Invitation Email
            </button>
          </div>
        </form>
      )}

      {invites.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
          <div className="font-semibold text-slate-700 dark:text-slate-200">
            Pending Workspace Invitations ({invites.length})
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {invites.map((inv) => (
              <div key={inv.id} className="py-2 flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold">{inv.fullName}</span>{' '}
                  <span className="text-slate-500">({inv.email})</span> ·{' '}
                  <span className="font-mono text-[#2563EB]">{inv.roleCode}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRevokeInvite(inv.id, inv.email)}
                  className="px-2.5 py-1 rounded border border-red-200 text-red-600 hover:bg-red-50"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading && members.length === 0 ? (
        <TableSkeleton rows={5} cols={4} />
      ) : (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
              <th className="py-3 px-4 font-semibold">Employee</th>
              <th className="py-3 px-4 font-semibold">Department</th>
              <th className="py-3 px-4 font-semibold">Assigned Role</th>
              <th className="py-3 px-4 font-semibold">Last Login</th>
              <th className="py-3 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {members.map((m) => (
              <tr key={m.membershipId}>
                <td className="py-3 px-4">
                  <div className="font-semibold">{m.fullName}</div>
                  <div className="text-[11px] text-slate-400">{m.email}</div>
                </td>
                <td className="py-3 px-4">{m.department}</td>
                <td className="py-3 px-4">
                  <select
                    value={m.roleCode}
                    onChange={(e) => handleRoleChange(m.membershipId, e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {roles.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-3 px-4 tabular-nums text-slate-500">
                  {m.lastLoginAt ? new Date(m.lastLoginAt).toLocaleString('en-GB') : 'Never'}
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleDeleteMember(m.membershipId, m.fullName)}
                    className="p-1.5 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    title={`Remove ${m.fullName}`}
                    aria-label={`Remove ${m.fullName}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
        <h2 className="font-display font-bold text-sm mb-3 flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#2563EB]" />
          <span>RBAC Roles Summary</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {loading && roles.length === 0 ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="shimmer-box h-3.5 w-32 rounded" />
                <div className="shimmer-box h-3 w-full rounded" />
              </div>
            ))
          ) : (
            roles.map((r) => (
              <div key={r.code} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                <div className="font-semibold text-[#0F172A] dark:text-white">{r.name}</div>
                <div className="text-slate-500 mt-0.5">{r.description}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. COMPANY SETTINGS                                                        */
/* -------------------------------------------------------------------------- */
export const SettingsView: React.FC<{ onUpdated?: () => void }> = ({ onUpdated }) => {
  const [company, setCompany] = useState<any>({});
  const [settings, setSettings] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch('/api/settings')
      .then((res) => {
        setCompany(res.company || {});
        setSettings(res.settings || {});
      })
      .catch((err: any) => setError(err.message || 'Failed to load company settings'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    setError('');
    setSaving(true);
    try {
      await apiFetch('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({ company, settings }),
      });
      setSaved(true);
      onUpdated?.();
    } catch (err: any) {
      setError(err.message || 'Failed to save company settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <DetailWorkspaceSkeleton />;
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Company Branding, Tax &amp; Estimation Settings
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configures Bangladesh BIN/TIN, default VAT, measurement shorthand mode, prefixes, and quotation clauses.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {saved && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
          <CheckCircle2 className="w-4 h-4" />
          <span>Company settings persisted to database.</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="font-display font-bold text-sm">Company Letterhead &amp; Registration</h2>
          <div>
            <label className="block font-medium mb-1">Company Legal Name *</label>
            <input
              required
              value={company.name || ''}
              onChange={(e) => setCompany({ ...company, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Studio Tagline</label>
            <input
              value={company.tagline || ''}
              onChange={(e) => setCompany({ ...company, tagline: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Dhaka Office Address</label>
            <input
              value={company.address || ''}
              onChange={(e) => setCompany({ ...company, address: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Phone</label>
              <input
                value={company.phone || ''}
                onChange={(e) => setCompany({ ...company, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Official Email</label>
              <input
                type="email"
                value={company.email || ''}
                onChange={(e) => setCompany({ ...company, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Website</label>
              <input
                value={company.website || ''}
                onChange={(e) => setCompany({ ...company, website: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">BIN / VAT Registration</label>
              <input
                value={company.binNumber || ''}
                onChange={(e) => setCompany({ ...company, binNumber: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">TIN Number</label>
              <input
                value={company.tinNumber || ''}
                onChange={(e) => setCompany({ ...company, tinNumber: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Company Brand Logo (PNG/JPEG/WebP, max 256 KB)</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={company.logoUrl || ''}
                onChange={(e) => setCompany({ ...company, logoUrl: e.target.value })}
                placeholder="https://... or upload PNG/JPEG/WebP below"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <label className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold cursor-pointer hover:border-[#00684a]">
                <span>Upload Logo</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (!ALLOWED_LOGO_MIME_TYPES.has(file.type)) {
                      setError('Only PNG, JPEG, or WebP images are permitted for company logos (SVG is blocked).');
                      return;
                    }
                    if (file.size > MAX_LOGO_FILE_BYTES) {
                      setError('Logo file exceeds the 256 KB size limit. Please optimize the image first.');
                      return;
                    }
                    setError('');
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setCompany((prev: any) => ({ ...prev, logoUrl: reader.result }));
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <div className="p-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white inline-block">
                <img
                  src={getSafeLogoSrc(company.logoUrl) || STUDIO_MATRA_LOGO_DATA_URL}
                  alt="Company Logo Preview"
                  className="max-h-14 max-w-[200px] object-contain"
                />
              </div>
              {!company.logoUrl && (
                <span className="text-[11px] text-slate-400">
                  Default Studio Matra logo active for PDF header &amp; watermark.
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="font-display font-bold text-sm">BOQ Measurement, Prefixes &amp; Financial Defaults</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Default Measurement Mode</label>
              <select
                value={settings.measurementMode || 'shorthand'}
                onChange={(e) => setSettings({ ...settings, measurementMode: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="shorthand">BD Feet-Inch Shorthand (9.4)</option>
                <option value="architectural">Architectural (9′-4″)</option>
                <option value="decimal_feet">Decimal Feet</option>
                <option value="mm">Millimeters (mm)</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Default VAT Rate (%)</label>
              <input
                type="number"
                step="0.5"
                value={settings.defaultTaxRate ?? 7.5}
                onChange={(e) => setSettings({ ...settings, defaultTaxRate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Default Profit Margin (%)</label>
              <input
                type="number"
                step="0.5"
                value={settings.defaultProfitMargin ?? 25}
                onChange={(e) => setSettings({ ...settings, defaultProfitMargin: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Default Wastage (%)</label>
              <input
                type="number"
                step="0.5"
                value={settings.defaultWastagePct ?? 5}
                onChange={(e) => setSettings({ ...settings, defaultWastagePct: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Billing Rounding Step (SFT)</label>
              <select
                value={settings.billingRoundingIncrement ?? '0'}
                onChange={(e) => setSettings({ ...settings, billingRoundingIncrement: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="0">Exact (No Rounding)</option>
                <option value="0.25">Round Up to 0.25 SFT</option>
                <option value="0.5">Round Up to 0.50 SFT</option>
                <option value="1">Round Up to 1.00 SFT</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Signature Title</label>
              <input
                value={settings.signatureTitle || 'Authorized Signatory'}
                onChange={(e) => setSettings({ ...settings, signatureTitle: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Quotation Prefix</label>
              <input
                value={settings.quotationPrefix || 'QTN'}
                onChange={(e) => setSettings({ ...settings, quotationPrefix: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Invoice Prefix</label>
              <input
                value={settings.invoicePrefix || 'INV'}
                onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Project Prefix</label>
              <input
                value={settings.projectPrefix || 'PRJ'}
                onChange={(e) => setSettings({ ...settings, projectPrefix: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Voucher Prefix</label>
              <input
                value={settings.voucherPrefix || 'VCH'}
                onChange={(e) => setSettings({ ...settings, voucherPrefix: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Default Introductory / Cover Letter (BOQ Page 1)</label>
            <textarea
              rows={3}
              value={settings.defaultIntro || ''}
              onChange={(e) => setSettings({ ...settings, defaultIntro: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Default Mode Of Payment Milestones (BOQ Page 3)</label>
            <textarea
              rows={3}
              value={settings.defaultPayment || ''}
              onChange={(e) => setSettings({ ...settings, defaultPayment: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Default Quotation Terms &amp; Conditions</label>
            <textarea
              rows={4}
              value={settings.termsAndConditions || ''}
              onChange={(e) => setSettings({ ...settings, termsAndConditions: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Default Warranty Text</label>
              <input
                value={settings.warrantyText || ''}
                onChange={(e) => setSettings({ ...settings, warrantyText: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Default Exclusions</label>
              <input
                value={settings.exclusionsText || ''}
                onChange={(e) => setSettings({ ...settings, exclusionsText: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>
      </div>

      <TotpSecurityPanel />
    </form>
  );
};

const TotpSecurityPanel: React.FC = () => {
  const [enabled, setEnabled] = useState(false);
  const [setupData, setSetupData] = useState<{ otpauthUri: string; manualSecret: string } | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    apiFetch('/api/auth/me')
      .then((res) => setEnabled(Boolean(res?.user?.twoFactorEnabled)))
      .catch(() => {});
  }, []);

  const startSetup = async () => {
    setErrMsg('');
    setStatusMsg('');
    try {
      const res = await apiFetch('/api/auth/2fa/setup', { method: 'POST' });
      setSetupData(res);
    } catch (e: any) {
      setErrMsg(e.message || 'Failed to initiate 2FA setup');
    }
  };

  const confirmSetup = async () => {
    setErrMsg('');
    try {
      const res = await apiFetch('/api/auth/2fa/verify', {
        method: 'POST',
        body: JSON.stringify({ code: verifyCode }),
      });
      setEnabled(true);
      setSetupData(null);
      setVerifyCode('');
      setRecoveryCodes(res.recoveryCodes || []);
      setStatusMsg('TOTP Two-Factor Authentication enabled. Save your one-time recovery codes securely.');
    } catch (e: any) {
      setErrMsg(e.message || 'Invalid verification code');
    }
  };

  const disable2fa = async () => {
    setErrMsg('');
    try {
      await apiFetch('/api/auth/2fa/disable', {
        method: 'POST',
        body: JSON.stringify({ password: disablePassword }),
      });
      setEnabled(false);
      setDisablePassword('');
      setRecoveryCodes([]);
      setStatusMsg('Two-Factor Authentication disabled.');
    } catch (e: any) {
      setErrMsg(e.message || 'Failed to disable 2FA');
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display font-bold text-sm flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#2563EB]" />
          <span>Account Security — Authenticator App (TOTP 2FA)</span>
        </h2>
        <span
          className={`px-2.5 py-0.5 rounded-full font-semibold ${
            enabled
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-slate-100 text-slate-600 border border-slate-200'
          }`}
        >
          {enabled ? 'Enabled' : 'Disabled'}
        </span>
      </div>

      {errMsg && <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700">{errMsg}</div>}
      {statusMsg && <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">{statusMsg}</div>}

      {!enabled && !setupData && (
        <button
          type="button"
          onClick={startSetup}
          className="px-3.5 py-2 rounded-lg bg-[#0F172A] dark:bg-[#2563EB] text-white font-semibold"
        >
          Enable TOTP Two-Factor Authentication
        </button>
      )}

      {setupData && (
        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
          <div className="font-semibold">1. Add this setup key to Google Authenticator, Authy, or 1Password:</div>
          <div className="font-mono text-xs p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 select-all break-all">
            {setupData.manualSecret}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              placeholder="Enter 6-digit authenticator code"
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
            <button
              type="button"
              onClick={confirmSetup}
              className="px-3.5 py-1.5 rounded-lg bg-[#10B981] text-white font-semibold"
            >
              Verify &amp; Activate
            </button>
            <button
              type="button"
              onClick={() => setSetupData(null)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {recoveryCodes.length > 0 && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 space-y-1.5">
          <div className="font-bold">Save these one-time recovery codes (shown only once):</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono">
            {recoveryCodes.map((c) => (
              <div key={c} className="px-2 py-1 bg-white rounded border border-amber-200 text-center">
                {c}
              </div>
            ))}
          </div>
        </div>
      )}

      {enabled && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="password"
            value={disablePassword}
            onChange={(e) => setDisablePassword(e.target.value)}
            placeholder="Current password to disable 2FA"
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <button
            type="button"
            onClick={disable2fa}
            className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 font-semibold"
          >
            Disable 2FA
          </button>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. HELP & SUPPORT                                                          */
/* -------------------------------------------------------------------------- */
export const HelpView: React.FC = () => {
  return (
    <div className="space-y-5 text-xs">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
        <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
          BOQ WIZ Guide — Bangladeshi Feet-Inch Standard &amp; Financial Controls
        </h1>
        <p className="text-slate-500 mt-1">
          Built specifically for interior architecture, turnkey contracting, and quantity surveying in Bangladesh.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="font-display font-bold text-sm flex items-center gap-2">
            <Ruler className="w-4 h-4 text-[#2563EB]" />
            <span>Bangladeshi Feet-Inch Shorthand Rules</span>
          </h2>
          <ul className="space-y-2 text-slate-600 dark:text-slate-300">
            <li><strong className="font-mono text-[#0F172A] dark:text-white">9.4</strong> = 9 feet 4 inches = 112 inches = 9.333333 ft (NOT 9.40 decimal feet).</li>
            <li><strong className="font-mono text-[#0F172A] dark:text-white">5.11</strong> = 5 feet 11 inches = 71 inches = 5.916667 ft.</li>
            <li><strong className="font-mono text-[#0F172A] dark:text-white">9.10</strong> = 9 feet 10 inches = 118 inches (trailing zero preserved by string parser).</li>
            <li><strong className="font-mono text-red-600">9.12</strong> = Rejected immediately because inches must be between 00 and 11.</li>
            <li><strong>Precision:</strong> 9.4 × 5.11 = 55.222222 SFT unrounded × ৳1,500 = ৳82,833.33 exact billing.</li>
          </ul>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="font-display font-bold text-sm flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#10B981]" />
            <span>Productivity &amp; Accounting Rules</span>
          </h2>
          <ul className="space-y-2 text-slate-600 dark:text-slate-300">
            <li><strong>Wastage Isolation:</strong> Wastage % increases internal material/labour cost only and never inflates client billing SFT.</li>
            <li><strong>Version Lock:</strong> Approved BOQ versions are permanently locked; create a revision to edit or compare diff.</li>
            <li><strong>Double-Entry Ledger:</strong> Every posted expense, invoice, and receipt generates a balanced voucher (Debit = Credit). Corrections use reversals, never deletion.</li>
            <li><strong>Client Advances:</strong> Advance deposits are recorded as Client Advance Liability (2100) until earned via invoices.</li>
          </ul>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
        <h2 className="font-display font-bold text-sm mb-3">Quick Workflow Links</h2>
        <div className="flex flex-wrap gap-2">
          <Link to="/projects/new" className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white font-semibold">+ New Project</Link>
          <Link to="/boqs/new" className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">+ New BOQ Schedule</Link>
          <Link to="/quotations/new" className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">+ Client Quotation</Link>
          <Link to="/expenses/new" className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">+ Record Expense</Link>
          <Link to="/reports" className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">Reports Center</Link>
          <Link to="/settings" className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">Company Settings</Link>
        </div>
      </div>
    </div>
  );
};
