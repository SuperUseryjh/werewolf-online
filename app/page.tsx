'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { Skull, User, Gamepad2, LogIn, Swords } from 'lucide-react';
import { getSocket } from '@/lib/socket';

export default function Home() {
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    const socket = getSocket();

    socket.on('game:created', ({ gameId, playerId }) => {
      localStorage.setItem('werewolf_gameId', gameId);
      localStorage.setItem('werewolf_playerId', playerId);
      router.push(`/game/${gameId}`);
    });

    socket.on('game:joined', ({ gameId, playerId }) => {
      localStorage.setItem('werewolf_gameId', gameId);
      localStorage.setItem('werewolf_playerId', playerId);
      router.push(`/game/${gameId}`);
    });

    socket.on('error', ({ message }) => {
      setError(message);
      setIsLoading(false);
    });

    return () => {
      socket.off('game:created');
      socket.off('game:joined');
      socket.off('error');
    };
  }, [router]);

  useEffect(() => {
    if (name) {
      localStorage.setItem('werewolf_name', name);
    }
  }, [name]);

  const handleCreate = () => {
    if (!name) return setError('请输入昵称');
    setIsLoading(true);
    getSocket().emit('game:create', { name });
  };

  const handleJoin = () => {
    if (!name || !joinCode) return setError('请输入昵称和游戏代码');
    setIsLoading(true);
    getSocket().emit('game:join', { name, joinCode });
  };

  return (
    <main className="min-h-screen bg-[#050505] text-white flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Atmosphere */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-red-900/20 rounded-full blur-[100px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-900/10 rounded-full blur-[100px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="z-10 w-full max-w-md space-y-8 text-center"
      >
        <div className="space-y-2">
          <motion.div
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ duration: 4, repeat: Infinity }}
            className="inline-block p-4 bg-red-900/20 rounded-full border border-red-500/30 mb-4"
          >
            <Skull className="w-12 h-12 text-red-500" />
          </motion.div>
          <h1 className="text-5xl font-black tracking-tighter uppercase italic">
            Werewolf <span className="text-red-500">Online</span>
          </h1>
          <p className="text-gray-400 font-medium">在这个充满背叛的夜晚，你能活下去吗？</p>
        </div>

        <div className="bg-white/5 backdrop-blur-xl border border-white/10 p-8 rounded-3xl shadow-2xl space-y-6">
          <div className="space-y-4">
            <div className="relative group">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 group-focus-within:text-red-500 transition-colors" />
              <input
                type="text"
                placeholder="设置你的昵称"
                className="w-full bg-black/40 border border-white/10 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-red-500/50 focus:ring-1 focus:ring-red-500/20 transition-all font-medium"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <AnimatePresence mode="wait">
              {isJoining ? (
                <motion.div
                  key="join-fields"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-4 overflow-hidden"
                >
                  <div className="relative group">
                    <Gamepad2 className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 group-focus-within:text-red-500 transition-colors" />
                    <input
                      type="text"
                      placeholder="游戏验证码"
                      maxLength={6}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-red-500/50 focus:ring-1 focus:ring-red-500/20 transition-all font-medium tracking-[0.5em] text-center"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value)}
                    />
                  </div>
                  <button
                    onClick={handleJoin}
                    disabled={isLoading}
                    className="w-full bg-white text-black font-bold py-4 rounded-2xl hover:bg-gray-200 disabled:opacity-50 disabled:hover:bg-gray-200 transition-colors flex items-center justify-center gap-2 group"
                  >
                    {isLoading ? (
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                        className="w-5 h-5 border-2 border-black border-t-transparent rounded-full"
                      />
                    ) : (
                      <LogIn className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    )}
                    {isLoading ? '加入中...' : '加入对局'}
                  </button>
                  <button
                    onClick={() => setIsJoining(false)}
                    disabled={isLoading}
                    className="w-full py-2 text-sm text-gray-500 hover:text-gray-300 disabled:opacity-50 transition-colors"
                  >
                    返回创建房间
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="create-fields"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-4 overflow-hidden"
                >
                  <button
                    onClick={handleCreate}
                    disabled={isLoading}
                    className="w-full bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:hover:bg-red-600 text-white font-bold py-4 rounded-2xl transition-colors flex items-center justify-center gap-2 group shadow-lg shadow-red-900/20"
                  >
                    {isLoading ? (
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                        className="w-5 h-5 border-2 border-white border-t-transparent rounded-full"
                      />
                    ) : (
                      <Swords className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                    )}
                    {isLoading ? '创建中...' : '创建新房间'}
                  </button>
                  <button
                    onClick={() => setIsJoining(true)}
                    disabled={isLoading}
                    className="w-full bg-white/5 hover:bg-white/10 disabled:opacity-50 text-white font-bold py-4 rounded-2xl border border-white/10 transition-colors"
                  >
                    我有验证码
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {error && (
            <motion.p
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-red-400 text-sm font-medium bg-red-900/20 py-2 border border-red-500/20 rounded-xl"
            >
              {error}
            </motion.p>
          )}
        </div>
      </motion.div>

      <div className="absolute bottom-10 text-gray-600 text-xs tracking-widest uppercase font-mono z-10">
        Werewolf Online v1.0 • Node.js + Express + SQLite
      </div>
    </main>
  );
}
