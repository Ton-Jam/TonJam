import React, { useEffect, useState } from 'react';
import { Award, Plus, Edit3, Trash2, Star, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  PlatformTaskInput,
  PlatformTaskRecord,
  deletePlatformTask,
  savePlatformTask,
  subscribePlatformTasks,
} from '@/services/taskService';

const EMPTY_TASK = (): PlatformTaskInput => ({
  title: '',
  description: '',
  category: 'Daily',
  rewardAmount: 50,
  total: 1,
  actionLabel: 'Start',
  actionTarget: '/discover',
  isFeatured: false,
  isActive: true,
});

export const TaskManager: React.FC = () => {
  const [tasks, setTasks] = useState<PlatformTaskRecord[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<PlatformTaskInput>(EMPTY_TASK);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsub = subscribePlatformTasks(setTasks);
    return () => unsub();
  }, []);

  const openNew = () => {
    setForm(EMPTY_TASK());
    setShowForm(true);
  };

  const openEdit = (t: PlatformTaskRecord) => {
    setForm({
      id: t.id,
      title: t.title,
      description: t.description,
      category: t.category,
      rewardAmount: t.rewardAmount,
      total: t.total,
      actionLabel: t.actionLabel,
      actionTarget: t.actionTarget,
      isFeatured: t.isFeatured,
      isActive: t.isActive,
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await savePlatformTask(form);
      toast.success(form.id ? 'Task updated.' : 'Task created.');
      setShowForm(false);
    } catch (err: any) {
      toast.error(err?.message || 'Could not save task.');
    } finally {
      setIsSaving(false);
    }
  };

  const toggleField = async (task: PlatformTaskRecord, field: 'isActive' | 'isFeatured') => {
    try {
      await savePlatformTask({ ...task, [field]: !task[field] });
    } catch (err: any) {
      toast.error(err?.message || 'Update failed.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deletePlatformTask(id);
      toast.success('Task removed.');
    } catch (err: any) {
      toast.error(err?.message || 'Delete failed.');
    }
  };

  return (
    <div className="space-y-4 overflow-x-clip">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#121620] p-4">
        <div>
          <h2 className="text-base font-bold text-white">Platform Tasks & Rewards</h2>
          <p className="text-xs text-white/55">
            Manage daily, music, community, and social earning tasks.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-xl bg-[#00B4D8] px-4 py-2 text-xs font-semibold text-[#080D1A]"
        >
          <Plus className="h-4 w-4" /> New Task
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="rounded-2xl bg-[#121620] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              {form.id ? 'Edit Platform Task' : 'Create Platform Task'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg bg-[#182032] p-1.5 text-white/70"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">Task Title</span>
              <input
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Stream 3 New Tracks"
                className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white outline-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] text-white/70">Category</span>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      category: e.target.value as PlatformTaskInput['category'],
                    }))
                  }
                  className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-xs text-white outline-none"
                >
                  <option value="Daily">Daily</option>
                  <option value="Music">Music</option>
                  <option value="Community">Community</option>
                  <option value="Social">Social</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-white/70">Reward (TJ)</span>
                <input
                  type="number"
                  min={0}
                  value={form.rewardAmount}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, rewardAmount: Number(e.target.value) || 0 }))
                  }
                  className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white tabular-nums outline-none"
                />
              </label>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] text-white/70">Description</span>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white outline-none resize-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">Goal Count</span>
              <input
                type="number"
                min={1}
                value={form.total || 1}
                onChange={(e) => setForm((p) => ({ ...p, total: Number(e.target.value) || 1 }))}
                className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white tabular-nums outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">Action Label</span>
              <input
                value={form.actionLabel || 'Start'}
                onChange={(e) => setForm((p) => ({ ...p, actionLabel: e.target.value }))}
                className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">Target Route</span>
              <input
                value={form.actionTarget || '/discover'}
                onChange={(e) => setForm((p) => ({ ...p, actionTarget: e.target.value }))}
                className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white outline-none"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs text-white/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive !== false}
                  onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="h-4 w-4 accent-[#00B4D8]"
                />
                Active
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-white/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.isFeatured)}
                  onChange={(e) => setForm((p) => ({ ...p, isFeatured: e.target.checked }))}
                  className="h-4 w-4 accent-[#00B4D8]"
                />
                Featured
              </label>
            </div>
            <div className="flex gap-2">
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
                {isSaving ? 'Saving...' : 'Save Task'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="space-y-2.5">
        {tasks.length === 0 ? (
          <div className="rounded-2xl bg-[#121620] p-10 text-center">
            <Award className="mx-auto mb-3 h-8 w-8 text-white/25" />
            <p className="text-sm font-semibold text-white/70">No platform tasks created</p>
          </div>
        ) : (
          tasks.map((t) => (
            <div
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#121620] p-4"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#182032] px-2 py-0.5 text-[10px] font-bold uppercase text-white/70">
                    {t.category}
                  </span>
                  <span className="text-xs font-bold text-[#00B4D8] tabular-nums">{t.reward}</span>
                  {!t.isActive && (
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] uppercase text-white/45">
                      Paused
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-white truncate">{t.title}</p>
                <p className="text-xs text-white/55 truncate">{t.description}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleField(t, 'isFeatured')}
                  className={`rounded-lg p-2 ${
                    t.isFeatured ? 'bg-amber-500/20 text-amber-300' : 'bg-[#182032] text-white/50'
                  }`}
                  title="Toggle featured"
                >
                  <Star className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleField(t, 'isActive')}
                  className={`rounded-lg px-2.5 py-1.5 text-[10px] font-bold uppercase ${
                    t.isActive ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/10 text-white/50'
                  }`}
                >
                  {t.isActive ? 'Active' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(t)}
                  className="rounded-lg bg-[#182032] p-2 text-white/75 hover:text-white"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(t.id)}
                  className="rounded-lg bg-rose-500/15 p-2 text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default TaskManager;
