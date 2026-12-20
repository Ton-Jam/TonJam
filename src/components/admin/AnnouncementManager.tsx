import React, { useEffect, useState } from 'react';
import {
  Megaphone,
  Plus,
  Edit3,
  Archive,
  Send,
  Trash2,
  Pin,
  Calendar,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AnnouncementInput,
  deleteAnnouncement,
  saveAnnouncement,
  subscribeAllAnnouncements,
  updateAnnouncementStatus,
} from '@/services/announcementService';
import type {
  Announcement,
  AnnouncementCategory,
  AnnouncementSeverity,
  AnnouncementStatus,
} from '@/types';

const toLocalInput = (iso?: string) => {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 16);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

const EMPTY_FORM = (): AnnouncementInput => ({
  title: '',
  body: '',
  category: 'platform',
  severity: 'info',
  status: 'draft',
  ctaLabel: '',
  destinationUrl: '',
  publishAt: toLocalInput(),
  expiresAt: '',
  pinned: false,
});

const CATEGORY_LABEL: Record<AnnouncementCategory, string> = {
  platform: 'Platform',
  feature: 'New Feature',
  maintenance: 'Maintenance',
  partnership: 'Partnership',
  promo: 'Music / NFT Promo',
};

const STATUS_STYLE: Record<AnnouncementStatus, string> = {
  draft: 'bg-white/10 text-white/70',
  scheduled: 'bg-sky-500/15 text-sky-300',
  published: 'bg-emerald-500/15 text-emerald-300',
  archived: 'bg-white/5 text-white/40',
};

export const AnnouncementManager: React.FC = () => {
  const [items, setItems] = useState<Announcement[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [form, setForm] = useState<AnnouncementInput>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsub = subscribeAllAnnouncements(setItems);
    return () => unsub();
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY_FORM());
    setShowForm(true);
  };

  const openEdit = (item: Announcement) => {
    setEditing(item);
    setForm({
      title: item.title,
      body: item.body,
      category: item.category,
      severity: item.severity,
      status: item.status,
      ctaLabel: item.ctaLabel || '',
      destinationUrl: item.destinationUrl || '',
      publishAt: toLocalInput(item.publishAt),
      expiresAt: item.expiresAt ? toLocalInput(item.expiresAt) : '',
      pinned: item.pinned,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await saveAnnouncement(
        {
          ...form,
          publishAt: new Date(form.publishAt).toISOString(),
          expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : undefined,
        },
        editing || undefined
      );
      toast.success(editing ? 'Announcement updated.' : 'Announcement saved.');
      setShowForm(false);
      setEditing(null);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save announcement.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatus = async (id: string, status: AnnouncementStatus) => {
    try {
      await updateAnnouncementStatus(id, status);
      toast.success(`Announcement ${status}.`);
    } catch (err: any) {
      toast.error(err?.message || 'Status update failed.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAnnouncement(id);
      toast.success('Announcement deleted.');
    } catch (err: any) {
      toast.error(err?.message || 'Delete failed.');
    }
  };

  return (
    <div className="space-y-4 overflow-x-clip">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#121620] p-4">
        <div>
          <h2 className="text-base font-bold text-white">Announcement Manager</h2>
          <p className="text-xs text-white/55">
            Published notices appear on the homepage announcement strip and in listener notifications.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-xl bg-[#00B4D8] px-4 py-2 text-xs font-semibold text-[#080D1A]"
        >
          <Plus className="h-4 w-4" />
          New Announcement
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-2xl bg-[#121620] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              {editing ? 'Edit Announcement' : 'Create Announcement'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg bg-[#182032] p-1.5 text-white/70 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">Headline</span>
              <input
                required
                maxLength={160}
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Scheduled maintenance window"
                className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white outline-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] text-white/70">Category</span>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, category: e.target.value as AnnouncementCategory }))
                  }
                  className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-xs text-white outline-none"
                >
                  {Object.entries(CATEGORY_LABEL).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-white/70">Severity</span>
                <select
                  value={form.severity}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, severity: e.target.value as AnnouncementSeverity }))
                  }
                  className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-xs text-white outline-none"
                >
                  <option value="info">Info</option>
                  <option value="important">Important</option>
                  <option value="warning">Warning</option>
                </select>
              </label>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] text-white/70">Message Body</span>
            <textarea
              required
              rows={3}
              maxLength={1500}
              value={form.body}
              onChange={(e) => setForm((p) => ({ ...p, body: e.target.value }))}
              className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white outline-none resize-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">Status</span>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((p) => ({ ...p, status: e.target.value as AnnouncementStatus }))
                }
                className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-xs text-white outline-none"
              >
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">Publish At</span>
              <input
                type="datetime-local"
                required
                value={form.publishAt}
                onChange={(e) => setForm((p) => ({ ...p, publishAt: e.target.value }))}
                className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-xs text-white outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">Expires At (optional)</span>
              <input
                type="datetime-local"
                value={form.expiresAt || ''}
                onChange={(e) => setForm((p) => ({ ...p, expiresAt: e.target.value }))}
                className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-xs text-white outline-none"
              />
            </label>
            <label className="flex items-center gap-2 rounded-xl bg-[#080D1A] px-3 py-2.5 mt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.pinned)}
                onChange={(e) => setForm((p) => ({ ...p, pinned: e.target.checked }))}
                className="h-4 w-4 accent-[#00B4D8]"
              />
              <span className="text-xs text-white/85">Pin to top</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">CTA Label (optional)</span>
              <input
                value={form.ctaLabel || ''}
                onChange={(e) => setForm((p) => ({ ...p, ctaLabel: e.target.value }))}
                placeholder="Learn more"
                className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">Destination URL (optional)</span>
              <input
                value={form.destinationUrl || ''}
                onChange={(e) => setForm((p) => ({ ...p, destinationUrl: e.target.value }))}
                placeholder="/marketplace or https://..."
                className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white outline-none"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl bg-[#182032] px-4 py-2 text-xs font-semibold text-white/75"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-[#00B4D8] px-5 py-2 text-xs font-semibold text-[#080D1A] disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : 'Save Announcement'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-2xl bg-[#121620] p-10 text-center">
            <Megaphone className="mx-auto mb-3 h-8 w-8 text-white/25" />
            <p className="text-sm font-semibold text-white/70">No announcements yet</p>
          </div>
        ) : (
          items.map((a) => (
            <div key={a.id} className="rounded-2xl bg-[#121620] p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLE[a.status]}`}>
                      {a.status}
                    </span>
                    <span className="rounded-md bg-[#182032] px-2 py-0.5 text-[10px] font-medium text-white/70">
                      {CATEGORY_LABEL[a.category]}
                    </span>
                    {a.pinned && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#00B4D8]">
                        <Pin className="h-3 w-3" /> Pinned
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-white">{a.title}</h4>
                  <p className="text-xs text-white/65 line-clamp-2">{a.body}</p>
                  <p className="inline-flex items-center gap-1 text-[11px] text-white/45 tabular-nums pt-0.5">
                    <Calendar className="h-3 w-3" />
                    Publish: {new Date(a.publishAt).toLocaleString()}
                    {a.expiresAt ? ` · Expires: ${new Date(a.expiresAt).toLocaleString()}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(a)}
                    className="rounded-lg bg-[#182032] px-2.5 py-1.5 text-[11px] text-white/80 hover:text-white"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  {a.status !== 'published' && (
                    <button
                      type="button"
                      onClick={() => handleStatus(a.id, 'published')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300"
                    >
                      <Send className="h-3 w-3" /> Publish
                    </button>
                  )}
                  {a.status !== 'archived' && (
                    <button
                      type="button"
                      onClick={() => handleStatus(a.id, 'archived')}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#182032] px-2.5 py-1.5 text-[11px] text-white/70"
                    >
                      <Archive className="h-3 w-3" /> Archive
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(a.id)}
                    className="rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[11px] text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default AnnouncementManager;
