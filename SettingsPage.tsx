import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export function SettingsPage() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      const res = await api.updateProfile({ name });
      setUser(res.user);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6 max-w-[680px]">
        <div>
          <h1 className="text-[24px] font-bold text-[#FAFAFA]">Account</h1>
          <p className="mt-1 text-[14px] text-[#A1A1AA]">
            Manage your workspace profile and active capabilities.
          </p>
        </div>

        <section className="rounded border border-[#27272A] bg-[#111114] p-6 space-y-5">
          <h2 className="text-[16px] font-semibold text-[#FAFAFA]">Profile Details</h2>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="profile-name" className="block text-[13px] font-medium text-[#E4E4E7]">
                Display name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSaved(false);
                }}
                className="w-full h-10 rounded border border-[#27272A] bg-[#09090B] px-3 text-[14px] text-[#FAFAFA] focus:border-[#FACC15] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-email" className="block text-[13px] font-medium text-[#E4E4E7]">
                Email address
              </label>
              <input
                id="profile-email"
                type="email"
                value={user?.email ?? ''}
                disabled
                className="w-full h-10 rounded border border-[#27272A] bg-[#09090B]/60 px-3 text-[14px] text-[#A1A1AA]"
              />
            </div>

            {error && (
              <div className="rounded border border-[#F87171]/40 bg-[#F87171]/10 px-3 py-2 text-[13px] text-[#FCA5A5]">
                {error}
              </div>
            )}

            <div className="flex items-center gap-3">
              <motion.button
                type="submit"
                whileTap={{ scale: 0.96 }}
                disabled={saving}
                className="h-10 rounded bg-[#FACC15] px-4 text-[14px] font-semibold text-[#09090B] hover:bg-[#EAB308] disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </motion.button>
              {saved && (
                <span className="inline-flex items-center gap-1 text-[13px] text-[#FACC15]">
                  <Check className="h-4 w-4" />
                  Saved
                </span>
              )}
            </div>
          </form>
        </section>

        <section className="rounded border border-[#27272A] bg-[#111114] p-6 space-y-3">
          <h2 className="text-[16px] font-semibold text-[#FAFAFA]">Workspace Capabilities</h2>
          <p className="text-[14px] text-[#A1A1AA]">
            Every LUMORA inspection tool is active for your account:
          </p>
          <ul className="grid sm:grid-cols-2 gap-2 text-[13px] text-[#E4E4E7] pt-1">
            <li className="inline-flex items-center gap-2">
              <Check className="h-4 w-4 text-[#FACC15]" />
              Single-page &amp; 5-page site crawls
            </li>
            <li className="inline-flex items-center gap-2">
              <Check className="h-4 w-4 text-[#FACC15]" />
              Contrast &amp; accessible hex diagnostics
            </li>
            <li className="inline-flex items-center gap-2">
              <Check className="h-4 w-4 text-[#FACC15]" />
              Keyboard tab-order &amp; focus audits
            </li>
            <li className="inline-flex items-center gap-2">
              <Check className="h-4 w-4 text-[#FACC15]" />
              JSON, Markdown &amp; HTML exports
            </li>
          </ul>
        </section>
      </div>
    </AppShell>
  );
}
