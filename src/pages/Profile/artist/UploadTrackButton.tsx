import React from 'react';
import { UploadCloud } from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';

export const UploadTrackButton: React.FC = () => {
  const navigate = useNavigate();

  return (
    <motion.button
      whileTap={{ scale: 0.96 }}
      onClick={() => navigate('/upload')}
      className="flex-1 bg-transparent border-0 shadow-none hover:bg-white/[0.03] text-slate-200 hover:text-white p-4 rounded-xl flex flex-col items-center justify-center gap-2 transition-all cursor-pointer select-none h-24"
    >
      <div className="p-2 bg-[#0052FF]/10 text-[#0052FF] rounded-xl">
        <UploadCloud className="w-5 h-5" />
      </div>
      <span className="text-[10px] font-bold uppercase tracking-wider">Upload Track</span>
    </motion.button>
  );
};

export default UploadTrackButton;
