import React, { useState, useEffect } from "react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { db, auth } from "@/lib/firebase";
import { collection, addDoc, getDocs, query, where } from "firebase/firestore";
import { toast } from "sonner";

interface EqPreset {
  id: string;
  name: string;
  bass: number;
  mids: number;
  treble: number;
  userId: string;
}

export const EqualizerView: React.FC = () => {
  const [bass, setBass] = useState(50);
  const [mids, setMids] = useState(50);
  const [treble, setTreble] = useState(50);
  const [presetName, setPresetName] = useState("");
  const [presets, setPresets] = useState<EqPreset[]>([]);

  useEffect(() => {
    const fetchPresets = async () => {
      if (!auth.currentUser) return;
      const q = query(
        collection(db, "users", auth.currentUser.uid, "eqPresets")
      );
      const querySnapshot = await getDocs(q);
      const fetchedPresets: EqPreset[] = [];
      querySnapshot.forEach((doc) => {
        fetchedPresets.push({ id: doc.id, ...doc.data() } as EqPreset);
      });
      setPresets(fetchedPresets);
    };
    fetchPresets();
  }, []);

  const savePreset = async () => {
    if (!auth.currentUser || !presetName) return;
    try {
      await addDoc(collection(db, "users", auth.currentUser.uid, "eqPresets"), {
        name: presetName,
        bass,
        mids,
        treble,
        userId: auth.currentUser.uid,
      });
      toast.success("Preset saved!");
      setPresetName("");
      // Refresh presets
      const q = query(
        collection(db, "users", auth.currentUser.uid, "eqPresets")
      );
      const querySnapshot = await getDocs(q);
      const fetchedPresets: EqPreset[] = [];
      querySnapshot.forEach((doc) => {
        fetchedPresets.push({ id: doc.id, ...doc.data() } as EqPreset);
      });
      setPresets(fetchedPresets);
    } catch (e) {
      toast.error("Failed to save preset");
    }
  };

  const loadPreset = (preset: EqPreset) => {
    setBass(preset.bass);
    setMids(preset.mids);
    setTreble(preset.treble);
    toast.success(`Loaded ${preset.name}`);
  };

  return (
    <div className="w-full h-full px-4 sm:px-6 py-6 flex flex-col gap-6 overflow-y-auto bg-zinc-950/90 text-white">
      <h2 className="text-xl font-semibold text-white">Equalizer</h2>
      <div className="space-y-5 bg-zinc-900/80 rounded-xl p-4 border-none">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm text-zinc-300">Bass</label>
            <span className="text-xs font-mono text-[#00A3FF] tabular-nums">{bass}%</span>
          </div>
          <Slider value={[bass]} onValueChange={(v) => setBass(v[0])} max={100} step={1} />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm text-zinc-300">Mids</label>
            <span className="text-xs font-mono text-[#00A3FF] tabular-nums">{mids}%</span>
          </div>
          <Slider value={[mids]} onValueChange={(v) => setMids(v[0])} max={100} step={1} />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm text-zinc-300">Treble</label>
            <span className="text-xs font-mono text-[#00A3FF] tabular-nums">{treble}%</span>
          </div>
          <Slider value={[treble]} onValueChange={(v) => setTreble(v[0])} max={100} step={1} />
        </div>
      </div>
      
      <div className="space-y-3 bg-zinc-900/80 rounded-xl p-4 border-none">
        <h3 className="text-base font-semibold text-white">Save Preset</h3>
        <div className="flex gap-2">
          <Input 
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Preset Name"
            className="bg-zinc-950/80 border-none text-white"
          />
          <Button onClick={savePreset} className="bg-[#00A3FF] hover:bg-[#24B8FF] text-white border-none min-h-[44px]">Save</Button>
        </div>
      </div>

      <div className="space-y-3 bg-zinc-900/80 rounded-xl p-4 border-none">
        <h3 className="text-base font-semibold text-white">Load Preset</h3>
        <div className="flex flex-wrap gap-2">
          {presets.map((preset) => (
            <Button key={preset.id} variant="secondary" onClick={() => loadPreset(preset)} className="bg-zinc-800 hover:bg-zinc-700 text-white border-none min-h-[40px]">
              {preset.name}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
};
