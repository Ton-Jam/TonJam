import { db, auth, handleFirestoreError, OperationType } from '@/lib/firebase';
import { collection, getDocs, doc, updateDoc, addDoc, deleteDoc, setDoc, query, where, limit, onSnapshot, serverTimestamp, increment } from 'firebase/firestore';
import { Task } from '@/types';

export const getTasks = async (): Promise<Task[]> => {
  if (!auth.currentUser) return [];
  try {
    const tasksRef = collection(db, `users/${auth.currentUser.uid}/tasks`);
    const snapshot = await getDocs(tasksRef);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${auth.currentUser.uid}/tasks`);
    return [];
  }
};

export const updateTaskProgress = async (taskId: string, progress: number) => {
  if (!auth.currentUser) return;
  try {
    const taskRef = doc(db, `users/${auth.currentUser.uid}/tasks`, taskId);
    await updateDoc(taskRef, { progress });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${auth.currentUser.uid}/tasks`);
  }
};

export const completeTask = async (taskId: string) => {
  if (!auth.currentUser) return;
  try {
    const taskRef = doc(db, `users/${auth.currentUser.uid}/tasks`, taskId);
    await updateDoc(taskRef, { completed: true, completedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${auth.currentUser.uid}/tasks`);
    throw error;
  }
};

export const claimTaskReward = async (taskId: string, rewardAmount: number, points: number) => {
  if (!auth.currentUser) return;
  const userId = auth.currentUser.uid;
  
  try {
    // 1. Mark task as claimed locally or on the user's subset
    // Depending on architecture, we might just store completed tasks in `taskCompletions`
    const completionRef = collection(db, 'taskCompletions');
    await addDoc(completionRef, {
      userId,
      taskId,
      completed: true,
      claimedAt: serverTimestamp(),
      rewardEarned: rewardAmount
    });

    // 2. Mark the task itself as claimed
    const taskRef = doc(db, `users/${userId}/tasks`, taskId);
    await updateDoc(taskRef, { claimed: true });

    // 3. Update user balance (if allowed by admin/server roles)
    try {
      const userRef = doc(db, 'users', userId);
      await updateDoc(userRef, {
        tjBalance: increment(rewardAmount),
        jamBalance: increment(rewardAmount)
      });
    } catch (balError) {
      // Balance writes are restricted to server/admin rules in production.
      // Completion and reward claim ledger entry above persist the user's earned reward.
      console.info('[taskService] Direct client balance write caught by security rule protection:', balError);
    }
    
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `taskCompletions`);
    throw error;
  }
};


export interface PlatformTaskInput {
  id?: string;
  title: string;
  description: string;
  category: 'Daily' | 'Music' | 'Community' | 'Social';
  rewardAmount: number;
  total?: number;
  actionLabel?: string;
  actionTarget?: string;
  isFeatured?: boolean;
  isActive?: boolean;
}

export interface PlatformTaskRecord extends PlatformTaskInput {
  id: string;
  reward: string;
  createdAt?: string;
  updatedAt?: string;
}

export function subscribePlatformTasks(
  onUpdate: (tasks: PlatformTaskRecord[]) => void
): () => void {
  const q = query(collection(db, 'tasks'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const raw = d.data() as Record<string, any>;
        const amount = Number(raw.rewardAmount ?? 0);
        return {
          id: d.id,
          title: String(raw.title || ''),
          description: String(raw.description || ''),
          category: (['Daily', 'Music', 'Community', 'Social'].includes(raw.category)
            ? raw.category
            : 'Daily') as PlatformTaskInput['category'],
          rewardAmount: amount,
          reward: String(raw.reward || `${amount} TJ`),
          total: Number(raw.total ?? 1),
          actionLabel: String(raw.actionLabel || 'Start'),
          actionTarget: String(raw.actionTarget || '/discover'),
          isFeatured: Boolean(raw.isFeatured),
          isActive: raw.isActive !== false,
          createdAt: raw.createdAt,
          updatedAt: raw.updatedAt,
        };
      });
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'tasks');
      onUpdate([]);
    }
  );
}

export async function savePlatformTask(input: PlatformTaskInput): Promise<PlatformTaskRecord> {
  if (!auth.currentUser) throw new Error('Administrator sign-in required.');
  const title = input.title.trim().slice(0, 160);
  if (!title) throw new Error('Task title is required.');
  const rewardAmount = Math.max(0, Number(input.rewardAmount) || 0);
  const nowIso = new Date().toISOString();
  const id = input.id || `task_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const payload: PlatformTaskRecord = {
    id,
    title,
    description: input.description.trim().slice(0, 600),
    category: input.category,
    rewardAmount,
    reward: `${rewardAmount} TJ`,
    total: Math.max(1, Math.round(Number(input.total) || 1)),
    actionLabel: (input.actionLabel?.trim() || 'Start').slice(0, 40),
    actionTarget: (input.actionTarget?.trim() || '/discover').slice(0, 256),
    isFeatured: Boolean(input.isFeatured),
    isActive: input.isActive !== false,
    updatedAt: nowIso,
    createdAt: input.id ? undefined : nowIso,
  };

  if (!payload.createdAt) {
    delete payload.createdAt;
  }

  await setDoc(doc(db, 'tasks', id), payload, { merge: true });
  return payload;
}

export async function deletePlatformTask(taskId: string): Promise<void> {
  if (!auth.currentUser) throw new Error('Administrator sign-in required.');
  await deleteDoc(doc(db, 'tasks', taskId));
}
