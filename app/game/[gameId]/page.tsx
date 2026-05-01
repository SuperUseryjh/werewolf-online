'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Skull, 
  Eye, 
  Shield, 
  MessageSquare, 
  Users, 
  User,
  Crown, 
  Play, 
  Check, 
  X, 
  ArrowRight,
  TrendingDown
} from 'lucide-react';
import { getSocket } from '@/lib/socket';

export default function GameRoom() {
  const { gameId } = useParams();
  const router = useRouter();
  const [gameState, setGameState] = useState<any>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [seerResult, setSeerResult] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [chatMessage, setChatMessage] = useState('');
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const storedPlayerId = localStorage.getItem('werewolf_playerId');
    const storedName = localStorage.getItem('werewolf_name');
    if (!storedPlayerId) {
      router.push('/');
      return;
    }
    setPlayerId(storedPlayerId);

    const socket = getSocket();

    socket.on('game:update', (data) => {
      setGameState(data);
      if (data.chatMessages && data.game?.status === 'waiting') {
        setChatMessages(data.chatMessages);
      }
    });

    socket.on('logs:update', ({ logs }) => {
      setGameState((prev: any) => ({ ...prev, logs }));
    });

    socket.on('seer:result', ({ role }) => {
      setSeerResult(role);
      setTimeout(() => setSeerResult(null), 5000);
    });

    socket.on('error', ({ message }) => {
      setError(message);
    });

    socket.on('chat:message', (data) => {
      setChatMessages((prev) => [...prev, data]);
    });

    socket.emit('game:join', { joinCode: null, gameId, name: storedName || 'Player' });

    return () => {
      socket.off('game:update');
      socket.off('logs:update');
      socket.off('seer:result');
      socket.off('error');
      socket.off('chat:message');
    };
  }, [gameId, router]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gameState?.logs]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  useEffect(() => {
    if (gameState?.game?.status === 'playing') {
      setChatMessages([]);
    }
  }, [gameState?.game?.status]);

  if (!gameState) return (
    <div className="min-h-screen bg-black flex items-center justify-center text-white font-mono uppercase tracking-widest animate-pulse">
      正在连接阴影世界...
    </div>
  );

  const me = gameState.players.find((p: any) => p.id === playerId);
  const isHost = me?.is_host === 1;
  const isAlive = me?.is_alive === 1;
  const isNight = gameState?.game?.phase === 'night';

  const handleStartGame = () => {
    getSocket().emit('game:start', { gameId });
  };

  const handleSendMessage = () => {
    if (!chatMessage.trim() || isNight) return;
    const storedName = localStorage.getItem('werewolf_name');
    getSocket().emit('chat:message', {
      gameId,
      playerId,
      name: storedName || 'Player',
      message: chatMessage,
    });
    setChatMessage('');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleAction = (targetId: string) => {
    if (!isAlive) return;
    getSocket().emit('game:action', { gameId, playerId, targetId });
  };

  const handleStartVoting = () => {
    getSocket().emit('game:start_voting', { gameId });
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'werewolf': return <Skull className="text-red-500" />;
      case 'seer': return <Eye className="text-blue-400" />;
      case 'doctor': return <Shield className="text-green-400" />;
      default: return <Users className="text-gray-400" />;
    }
  };

  const currentRole = me?.role;

  return (
    <main className="min-h-screen bg-[#050505] text-white flex flex-col md:flex-row p-4 gap-4 overflow-hidden">
      {/* Sidebar - Players */}
      <div className="w-full md:w-80 flex flex-col gap-4">
        <div className="bg-white/5 border border-white/10 rounded-3xl p-6 flex flex-col h-full">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-black uppercase italic tracking-tighter flex items-center gap-2">
              <Users className="w-5 h-5 text-red-500" />
              存活者 ({gameState.players.filter((p: any) => p.is_alive).length}/{gameState.players.length})
            </h2>
            <div className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-xs font-mono">
              ROOM: {gameState.game.join_code}
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto pr-2 custom-scrollbar">
            {gameState.players.map((player: any) => (
              <motion.div
                key={player.id}
                layout
                className={`relative p-4 rounded-2xl border transition-all ${
                  player.is_alive 
                    ? 'bg-white/5 border-white/10' 
                    : 'bg-black/40 border-white/5 opacity-50 grayscale'
                } ${player.id === playerId ? 'ring-2 ring-red-500/50 border-red-500/30' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${player.is_alive ? 'bg-white/10' : 'bg-white/5'}`}>
                      {player.is_host ? <Crown className="w-5 h-5 text-yellow-500" /> : <User className="w-5 h-5 text-gray-500" />}
                    </div>
                    <div>
                      <p className="font-bold">{player.name}</p>
                      <p className="text-[10px] uppercase tracking-widest text-gray-500">
                        {player.id === playerId ? '你自己' : player.is_host ? '房主' : '玩家'}
                      </p>
                    </div>
                  </div>
                  {!player.is_alive && <Skull className="w-5 h-5 text-red-500/50" />}
                </div>

                {/* Night Actions UI */}
                {isAlive && gameState.game.status === 'playing' && player.id !== playerId && player.is_alive && (
                  <div className="mt-3">
                    {gameState.game.step === 'wolves' && currentRole === 'werewolf' && (
                      <button 
                        onClick={() => handleAction(player.id)}
                        className="w-full py-2 bg-red-900/30 hover:bg-red-900/50 border border-red-500/30 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors flex items-center justify-center gap-2"
                      >
                        <Skull className="w-3 h-3" /> 猎杀
                      </button>
                    )}
                    {gameState.game.step === 'seer' && currentRole === 'seer' && (
                      <button 
                         onClick={() => handleAction(player.id)}
                        className="w-full py-2 bg-blue-900/30 hover:bg-blue-900/50 border border-blue-500/30 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors flex items-center justify-center gap-2"
                      >
                        <Eye className="w-3 h-3" /> 查验
                      </button>
                    )}
                    {gameState.game.step === 'voting' && (
                      <button 
                         onClick={() => handleAction(player.id)}
                        className="w-full py-2 bg-white/5 hover:bg-white/10 border border-white/20 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors flex items-center justify-center gap-2"
                      >
                        <Check className="w-3 h-3" /> 投票处决
                      </button>
                    )}
                  </div>
                )}
              </motion.div>
            ))}
          </div>

          {gameState.game.status === 'waiting' && isHost && (
            <button
              onClick={handleStartGame}
              disabled={gameState.players.length < 4}
              className="mt-6 w-full py-4 bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:hover:bg-red-600 text-white font-bold rounded-2xl transition-all shadow-lg shadow-red-900/20 flex items-center justify-center gap-2 uppercase tracking-widest"
            >
              <Play className="w-5 h-5" /> 开始游戏
            </button>
          )}

           {gameState.game.step === 'discussion' && isHost && (
            <button
              onClick={handleStartVoting}
              className="mt-6 w-full py-4 bg-white text-black font-bold rounded-2xl transition-all flex items-center justify-center gap-2 uppercase tracking-widest"
            >
              <Check className="w-5 h-5" /> 进入投票阶段
            </button>
          )}
        </div>
      </div>

      {/* Main Content - Game Board */}
      <div className="flex-1 flex flex-col gap-4">
        {/* Phase Header */}
        <div className="bg-white/5 border border-white/10 rounded-3xl p-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className={`p-4 rounded-2xl ${gameState.game.phase === 'night' ? 'bg-indigo-900/30' : 'bg-orange-500/10'}`}>
              {gameState.game.phase === 'night' ? <Skull className="w-8 h-8 text-indigo-400" /> : <Users className="w-8 h-8 text-orange-400" />}
            </div>
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-gray-500 font-bold">
                {gameState.game.status === 'waiting' ? '等待玩家' : gameState.game.status === 'finished' ? '游戏结束' : gameState.game.phase === 'night' ? '夜晚阶段' : '白天阶段'}
              </p>
              <h1 className="text-3xl font-black uppercase tracking-tighter italic">
                {gameState.game.status === 'waiting' ? '等待仪式开始...' : 
                 gameState.game.status === 'finished' ? (gameState.game.winner === 'wolves' ? '狼人胜利' : '村民胜利') :
                 gameState.game.step === 'wolves' ? '天黑请闭眼，狼人请睁眼' :
                 gameState.game.step === 'seer' ? '预言家请睁眼，查验身份' :
                 gameState.game.step === 'discussion' ? '天亮了，请大家开始发言' :
                 gameState.game.step === 'voting' ? '投票决定处决时刻' : '未知阶段'}
              </h1>
            </div>
          </div>
        </div>

        {/* Action Center / Result Display */}
        <div className="flex-1 bg-white/5 border border-white/10 rounded-[2.5rem] p-8 flex flex-col items-center justify-center relative overflow-hidden">
          <AnimatePresence mode="wait">
            {seerResult && (
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 1.5, opacity: 0 }}
                className="absolute z-20 bg-black/80 backdrop-blur-3xl border border-white/20 p-12 rounded-[3rem] text-center shadow-2xl"
              >
                <p className="text-sm uppercase tracking-widest text-gray-400 mb-2">查验结果</p>
                <div className="flex items-center justify-center gap-4 mb-4">
                  {getRoleIcon(seerResult)}
                  <p className="text-4xl font-black uppercase tracking-tighter italic">{seerResult === 'werewolf' ? '狼人' : '好人'}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="text-center space-y-6 max-w-lg">
            {!me?.role && gameState.game.status === 'waiting' && (
              <div className="space-y-4">
                <div className="text-6xl font-black text-white/10 animate-bounce">?</div>
                <p className="text-gray-500 font-medium">命运正在交织，角色尚待揭晓...</p>
              </div>
            )}

            {currentRole && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-10 rounded-[3rem] border-2 shadow-2xl ${
                  currentRole === 'werewolf' ? 'bg-red-900/10 border-red-500/30' : 'bg-blue-900/10 border-blue-500/20'
                }`}
              >
                <p className="text-xs uppercase tracking-[0.5em] text-gray-500 mb-4 font-bold">你的身份</p>
                <div className="flex items-center justify-center gap-6 mb-6">
                  {getRoleIcon(currentRole)}
                  <h2 className="text-6xl font-black uppercase tracking-tighter italic">
                    {currentRole === 'werewolf' ? '狼人' : 
                     currentRole === 'seer' ? '预言家' : 
                     currentRole === 'doctor' ? '守卫' : '村民'}
                  </h2>
                </div>
                <p className="text-gray-400 text-sm leading-relaxed max-w-xs mx-auto">
                  {currentRole === 'werewolf' ? '混入人群中，在夜晚杀掉所有人。' : 
                   currentRole === 'seer' ? '在夜晚查验一名玩家的真实身份。' : 
                   currentRole === 'doctor' ? '在夜晚选择一名玩家进行守护。' : '保护村庄，找出隐藏在人群中的狼人。'}
                </p>
              </motion.div>
            )}
          </div>
        </div>

        {/* Logs / Chat */}
        <div className="h-64 bg-white/5 border border-white/10 rounded-3xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-gray-500 uppercase tracking-widest text-xs font-bold">
              <MessageSquare className="w-4 h-4" /> 游戏日志
            </div>
            {gameState?.game?.status === 'waiting' && (
              <span className="text-xs text-gray-600 font-mono">讨论阶段</span>
            )}
          </div>
          <div className="flex-1 overflow-y-auto space-y-2 pr-4 custom-scrollbar font-mono text-sm mb-3">
            {gameState.logs.map((log: any) => (
              <div key={log.id} className="flex gap-3 text-gray-400 group">
                <span className="opacity-20 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                  {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span className={log.message.includes('狼人') ? 'text-red-400' : log.message.includes('处决') ? 'text-yellow-400' : ''}>
                  {log.message}
                </span>
              </div>
            ))}
            {gameState?.game?.status === 'waiting' && chatMessages.map((msg, i) => (
              <div key={i} className="flex gap-3 text-blue-400 group">
                <span className="opacity-20 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span>
                  <span className="font-bold">{msg.name}:</span> {msg.message}
                </span>
              </div>
            ))}
            <div ref={logEndRef} />
            <div ref={chatEndRef} />
          </div>
          
          {gameState?.game?.status === 'waiting' && (
            <div className="flex gap-2 pt-3 border-t border-white/10">
              <input
                type="text"
                value={chatMessage}
                onChange={(e) => setChatMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="说点什么..."
                className="flex-1 bg-black/40 border border-white/10 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-white/20 transition-all"
              />
              <button
                onClick={handleSendMessage}
                disabled={!chatMessage.trim()}
                className="px-4 py-2 bg-white text-black font-bold rounded-xl disabled:opacity-50 hover:bg-gray-200 transition-colors"
              >
                发送
              </button>
            </div>
          )}
        </div>
      </div>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.02);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.2);
        }
      `}</style>
    </main>
  );
}
