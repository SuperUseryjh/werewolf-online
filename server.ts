import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import next from 'next';
import { v4 as uuidv4 } from 'uuid';
import db, { initDb } from './lib/db';

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

const port = 3000;

// Initialize Database
initDb();

app.prepare().then(() => {
  const server = express();
  const httpServer = createServer(server);
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
    },
  });

  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    socket.on('game:create', ({ name }) => {
      const gameId = uuidv4();
      const joinCode = Math.floor(100000 + Math.random() * 900000).toString();
      const playerId = uuidv4();

      db.prepare('INSERT INTO games (id, join_code, status, phase) VALUES (?, ?, ?, ?)').run(
        gameId,
        joinCode,
        'waiting',
        'none'
      );

      db.prepare('INSERT INTO players (id, game_id, socket_id, name, is_host) VALUES (?, ?, ?, ?, ?)').run(
        playerId,
        gameId,
        socket.id,
        name,
        1
      );

      socket.join(gameId);
      socket.emit('game:created', { gameId, joinCode, playerId });
      broadcastGameState(gameId);
    });

    socket.on('game:join', ({ joinCode, gameId, name }) => {
      let game;
      if (joinCode) {
        game = db.prepare('SELECT id, status FROM games WHERE join_code = ?').get(joinCode) as any;
      } else if (gameId) {
        game = db.prepare('SELECT id, status FROM games WHERE id = ?').get(gameId) as any;
      }

      if (!game) {
        socket.emit('error', { message: '游戏不存在' });
        return;
      }

      // Check if player already exists in this game with this socket or name
      const existingPlayer = db.prepare('SELECT id FROM players WHERE game_id = ? AND name = ?').get(game.id, name) as any;
      
      let playerId;
      if (existingPlayer) {
        playerId = existingPlayer.id;
        db.prepare('UPDATE players SET socket_id = ? WHERE id = ?').run(socket.id, playerId);
      } else {
        if (game.status !== 'waiting') {
          socket.emit('error', { message: '游戏已经开始或结束' });
          return;
        }
        playerId = uuidv4();
        db.prepare('INSERT INTO players (id, game_id, socket_id, name) VALUES (?, ?, ?, ?)').run(
          playerId,
          game.id,
          socket.id,
          name
        );
        // Log join
        db.prepare('INSERT INTO game_logs (game_id, message) VALUES (?, ?)').run(game.id, `${name} 加入了游戏`);
      }

      socket.join(game.id);
      socket.emit('game:joined', { gameId: game.id, playerId });
      broadcastGameState(game.id);
    });

    socket.on('game:start', ({ gameId }) => {
      const players = db.prepare('SELECT * FROM players WHERE game_id = ?').all() as any[];
      if (players.length < 4) {
        socket.emit('error', { message: '至少需要4名玩家才能开始游戏' });
        return;
      }

      // Assign roles
      const roles = getRolesForCount(players.length);
      const shuffledRoles = roles.sort(() => Math.random() - 0.5);

      players.forEach((player, i) => {
        db.prepare('UPDATE players SET role = ? WHERE id = ?').run(shuffledRoles[i], player.id);
      });

      db.prepare("UPDATE games SET status = 'playing', phase = 'night', step = 'wolves' WHERE id = ?").run(gameId);

      broadcastGameState(gameId);
      broadcastLog(gameId, '游戏开始！进入夜晚...');
    });

    socket.on('game:action', ({ gameId, playerId, targetId }) => {
      const game = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId) as any;
      const player = db.prepare('SELECT * FROM players WHERE id = ?').get(playerId) as any;

      if (!game || !player || !player.is_alive) return;

      // Simple implementation: transition based on step
      // In a real game, we'd wait for all wolves/etc.
      // For this MVP, we'll auto-transition for speed
      
      if (game.step === 'wolves' && player.role === 'werewolf') {
        // Wolves kill
        db.prepare('UPDATE players SET is_alive = 0 WHERE id = ?').run(targetId);
        const target = db.prepare('SELECT name FROM players WHERE id = ?').get(targetId) as any;
        broadcastLog(gameId, `昨晚，${target.name} 被杀了`);
        
        // Next step: Seer
        db.prepare("UPDATE games SET step = 'seer' WHERE id = ?").run(gameId);
        broadcastGameState(gameId);
      } else if (game.step === 'seer' && player.role === 'seer') {
        const target = db.prepare('SELECT role FROM players WHERE id = ?').get(targetId) as any;
        socket.emit('seer:result', { role: target.role });
        
        // Next step: discussion
        db.prepare("UPDATE games SET phase = 'day', step = 'discussion' WHERE id = ?").run(gameId);
        broadcastGameState(gameId);
      } else if (game.step === 'voting') {
        // Execute target
        db.prepare('UPDATE players SET is_alive = 0 WHERE id = ?').run(targetId);
        const target = db.prepare('SELECT name FROM players WHERE id = ?').get(targetId) as any;
        broadcastLog(gameId, `村民投票处决了 ${target.name}`);
        
        // Check win conditions
        checkWin(gameId);
        
        // Loop back to night if not finished
        const updatedGame = db.prepare('SELECT status FROM games WHERE id = ?').get(gameId) as any;
        if (updatedGame.status === 'playing') {
          db.prepare("UPDATE games SET phase = 'night', step = 'wolves' WHERE id = ?").run(gameId);
        }
        broadcastGameState(gameId);
      }
    });

    socket.on('game:start_voting', ({ gameId }) => {
      db.prepare("UPDATE games SET step = 'voting' WHERE id = ?").run(gameId);
      broadcastGameState(gameId);
      broadcastLog(gameId, '讨论结束，开始投票处决！');
    });

    socket.on('chat:message', ({ gameId, playerId, name, message }) => {
      const game = db.prepare('SELECT status FROM games WHERE id = ?').get(gameId) as any;
      if (!game || game.status !== 'waiting') return;
      
      // Save to database
      db.prepare('INSERT INTO chat_messages (game_id, player_id, player_name, message) VALUES (?, ?, ?, ?)').run(
        gameId,
        playerId,
        name,
        message
      );
      
      io.to(gameId).emit('chat:message', {
        playerId,
        name,
        message,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
      // Optional: Handle player leaving
    });
  });

  function broadcastGameState(gameId: string) {
    const game = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId) as any;
    const players = db.prepare('SELECT id, name, is_alive, is_host, role FROM players WHERE game_id = ?').all(gameId) as any[];
    const logs = db.prepare('SELECT * FROM game_logs WHERE game_id = ? ORDER BY created_at DESC LIMIT 20').all(gameId) as any[];
    const chatMessages = db.prepare('SELECT player_id as playerId, player_name as name, message, created_at as timestamp FROM chat_messages WHERE game_id = ? ORDER BY created_at ASC LIMIT 50').all(gameId) as any[];

    io.to(gameId).emit('game:update', { game, players, logs, chatMessages });
  }

  function broadcastLog(gameId: string, message: string) {
    db.prepare('INSERT INTO game_logs (game_id, message) VALUES (?, ?)').run(gameId, message);
    const logs = db.prepare('SELECT * FROM game_logs WHERE game_id = ? ORDER BY created_at DESC LIMIT 20').all() as any[];
    io.to(gameId).emit('logs:update', { logs });
  }

  function getRolesForCount(count: number): string[] {
    const roles = ['werewolf', 'seer', 'villager', 'villager'];
    if (count > 4) roles.push('werewolf');
    if (count > 5) roles.push('doctor');
    while (roles.length < count) {
      roles.push('villager');
    }
    return roles;
  }

  function checkWin(gameId: string) {
    const players = db.prepare('SELECT role, is_alive FROM players WHERE game_id = ?').all() as any[];
    const aliveWolves = players.filter(p => p.role === 'werewolf' && p.is_alive).length;
    const aliveVillagers = players.filter(p => p.role !== 'werewolf' && p.is_alive).length;

    if (aliveWolves === 0) {
      db.prepare("UPDATE games SET status = 'finished', winner = 'villagers' WHERE id = ?").run(gameId);
      broadcastLog(gameId, '所有狼人已死，村民获胜！');
    } else if (aliveWolves >= aliveVillagers) {
      db.prepare("UPDATE games SET status = 'finished', winner = 'wolves' WHERE id = ?").run(gameId);
      broadcastLog(gameId, '狼人数量超过或等于村民，狼人获胜！');
    }
  }

  server.all('/{*path}', (req, res) => {
    return handle(req, res);
  });

  httpServer.listen(port, () => {
    console.log(`> Ready on http://localhost:${port}`);
  });
});
