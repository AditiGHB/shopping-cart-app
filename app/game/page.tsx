'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { RealtimeChannel } from '@supabase/supabase-js'

// ── Constants ────────────────────────────────────────────────
const CW = 900, CH = 580
const HUD = 52, MAR = 28
const FX = MAR, FW = CW - MAR * 2
const FY = HUD + MAR, FH = CH - HUD - MAR * 2
const GW = 16, GH = 124, GY = FY + (FH - GH) / 2
const MATCH = 90
const TICK = 1000 / 30 // 30fps broadcast

// ── Types ────────────────────────────────────────────────────
type Phase = 'playing' | 'goal' | 'over'
type NetState = {
  ball: { x: number; y: number; vx: number; vy: number }
  p1: { x: number; y: number }
  p2: { x: number; y: number }
  score: { p1: number; p2: number }
  timer: number
  phase: Phase
  scorer?: 'p1' | 'p2'
  pts: { x: number; y: number; vx: number; vy: number; r: number; col: string; life: number; dec: number }[]
}

// ── Audio ─────────────────────────────────────────────────────
let ac: AudioContext | null = null
function getAC() {
  if (!ac) ac = new (window.AudioContext || (window as any).webkitAudioContext)()
  if (ac.state === 'suspended') ac.resume()
  return ac
}
function sndKick() {
  try {
    const a = getAC(), buf = a.createBuffer(1, a.sampleRate * 0.09, a.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 1.8)
    const src = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter()
    f.type = 'bandpass'; f.frequency.value = 200
    src.buffer = buf; src.connect(f); f.connect(g); g.connect(a.destination)
    g.gain.value = 0.5; src.start()
  } catch (_) {}
}
function sndGoal() {
  try {
    const a = getAC()
    ;[523, 659, 784, 988, 1319].forEach((f, i) => {
      const o = a.createOscillator(), g = a.createGain()
      o.connect(g); g.connect(a.destination); o.type = 'sine'; o.frequency.value = f
      const t = a.currentTime + i * 0.13
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38)
      o.start(t); o.stop(t + 0.38)
    })
  } catch (_) {}
}
function sndWall() {
  try {
    const a = getAC(), o = a.createOscillator(), g = a.createGain()
    o.connect(g); g.connect(a.destination); o.type = 'sine'; o.frequency.value = 85
    g.gain.setValueAtTime(0.15, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.08)
    o.start(); o.stop(a.currentTime + 0.08)
  } catch (_) {}
}
function sndWhistle() {
  try {
    const a = getAC()
    ;[0, 0.38].forEach(delay => {
      const o = a.createOscillator(), g = a.createGain()
      o.connect(g); g.connect(a.destination); o.type = 'sine'
      const t = a.currentTime + delay
      o.frequency.setValueAtTime(1350, t); o.frequency.linearRampToValueAtTime(1600, t + 0.18)
      g.gain.setValueAtTime(0.13, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28)
      o.start(t); o.stop(t + 0.28)
    })
  } catch (_) {}
}

// ── Drawing ──────────────────────────────────────────────────
function drawField(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#0a0e16'; ctx.fillRect(0, HUD, CW, CH - HUD)
  const sw = FW / 10
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1b4d2e' : '#1f5533'
    ctx.fillRect(FX + i * sw, FY, sw, FH)
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2.5
  ctx.strokeRect(FX, FY, FW, FH)
  ctx.beginPath(); ctx.moveTo(FX + FW / 2, FY); ctx.lineTo(FX + FW / 2, FY + FH); ctx.stroke()
  ctx.beginPath(); ctx.arc(FX + FW / 2, FY + FH / 2, 58, 0, Math.PI * 2); ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(FX + FW / 2, FY + FH / 2, 3, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.5
  const pb = 105, ph = 190, pbY = FY + (FH - ph) / 2
  ctx.strokeRect(FX, pbY, pb, ph); ctx.strokeRect(FX + FW - pb, pbY, pb, ph)
  const co = 14
  ;[[FX, FY, 0, Math.PI / 2], [FX + FW, FY, Math.PI / 2, Math.PI],
    [FX + FW, FY + FH, Math.PI, 3 * Math.PI / 2], [FX, FY + FH, 3 * Math.PI / 2, 2 * Math.PI]
  ].forEach(([cx, cy, sa, ea]) => {
    ctx.beginPath(); ctx.arc(cx, cy, co, sa, ea); ctx.stroke()
  })
  ;[true, false].forEach(left => {
    const gx = left ? FX - GW : FX + FW
    ctx.fillStyle = 'rgba(80,120,80,0.18)'; ctx.fillRect(gx, GY, GW, GH)
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 0.6
    for (let i = 0; i <= GH; i += 11) { ctx.beginPath(); ctx.moveTo(gx, GY + i); ctx.lineTo(gx + GW, GY + i); ctx.stroke() }
    for (let i = 0; i <= GW; i += 8) { ctx.beginPath(); ctx.moveTo(gx + i, GY); ctx.lineTo(gx + i, GY + GH); ctx.stroke() }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5
    const lx = left ? FX : FX + FW, bx = left ? FX - GW : FX + FW + GW
    ctx.beginPath(); ctx.moveTo(lx, GY); ctx.lineTo(bx, GY); ctx.lineTo(bx, GY + GH); ctx.lineTo(lx, GY + GH); ctx.stroke()
  })
}

function drawEntity(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, hi: string, lbl: string) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + r - 2, r * 0.85, r * 0.32, 0, 0, Math.PI * 2); ctx.fill()
  ctx.shadowColor = col; ctx.shadowBlur = 14
  const g = ctx.createRadialGradient(x - r * 0.28, y - r * 0.28, 1, x, y, r)
  g.addColorStop(0, hi); g.addColorStop(1, col)
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.shadowBlur = 0
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.stroke()
  ctx.fillStyle = '#fff'; ctx.font = `bold ${lbl.length > 1 ? 9 : 12}px -apple-system,sans-serif`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lbl, x, y + 0.5)
}

function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const r = 11
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x, y + r - 1, r * 0.88, r * 0.34, 0, 0, Math.PI * 2); ctx.fill()
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.32, 1, x, y, r)
  g.addColorStop(0, '#fff'); g.addColorStop(1, '#d8d8d8')
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#1a1a1a'
  patch(ctx, x, y, r * 0.33)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2
    patch(ctx, x + Math.cos(a) * r * 0.63, y + Math.sin(a) * r * 0.63, r * 0.23)
  }
}

function patch(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
      : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
  }
  ctx.closePath(); ctx.fill()
}

function drawHUD(ctx: CanvasRenderingContext2D, score: { p1: number; p2: number }, timer: number, isHost: boolean, roomCode: string) {
  ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, CW, HUD)
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(0, HUD); ctx.lineTo(CW, HUD); ctx.stroke()
  ctx.font = '10px -apple-system,sans-serif'; ctx.textBaseline = 'middle'
  ctx.fillStyle = '#e63946'; ctx.textAlign = 'left'; ctx.fillText(isHost ? 'YOU' : 'P1', 18, HUD / 2 - 9)
  ctx.fillStyle = '#4895ef'; ctx.textAlign = 'right'; ctx.fillText(isHost ? 'P2' : 'YOU', CW - 18, HUD / 2 - 9)
  ctx.font = 'bold 32px "Courier New",monospace'; ctx.textBaseline = 'middle'
  ctx.fillStyle = '#e63946'; ctx.textAlign = 'center'; ctx.fillText(String(score.p1), CW / 2 - 62, HUD / 2 + 1)
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.font = 'bold 22px "Courier New",monospace'; ctx.fillText(':', CW / 2, HUD / 2 + 1)
  ctx.fillStyle = '#4895ef'; ctx.font = 'bold 32px "Courier New",monospace'; ctx.fillText(String(score.p2), CW / 2 + 62, HUD / 2 + 1)
  const m = Math.floor(timer / 60), s = Math.floor(timer % 60)
  const flash = timer < 15 && Math.floor(timer * 2) % 2 === 0
  ctx.fillStyle = flash ? '#f4c430' : 'rgba(255,255,255,0.55)'
  ctx.font = 'bold 15px "Courier New",monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'
  ctx.fillText(`${m}:${String(s).padStart(2, '0')}`, CW - 18, HUD / 2 + 1)
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.font = '10px "Courier New",monospace'
  ctx.textAlign = 'left'; ctx.fillText(`ROOM: ${roomCode}`, 18, HUD / 2 + 9)
}

// ── Physics helpers ───────────────────────────────────────────
const hypot = (dx: number, dy: number) => Math.hypot(dx, dy)
const norm = (dx: number, dy: number): [number, number] => { const d = hypot(dx, dy) || 1; return [dx / d, dy / d] }
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

// ── Component ─────────────────────────────────────────────────
export default function GamePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const channelRef = useRef<RealtimeChannel | null>(null)
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const rafRef = useRef<number>(0)
  const keysRef = useRef<Record<string, boolean>>({})
  const guestInputRef = useRef({ dx: 0, dy: 0 })
  const remoteStateRef = useRef<NetState | null>(null)
  const gameRef = useRef({
    ball: { x: FX + FW / 2, y: FY + FH / 2, vx: 1, vy: 0.5 },
    p1: { x: FX + FW * 0.22, y: FY + FH / 2, vx: 0, vy: 0 },
    p2: { x: FX + FW * 0.78, y: FY + FH / 2, vx: 0, vy: 0 },
    score: { p1: 0, p2: 0 },
    timer: MATCH,
    phase: 'playing' as Phase,
    scorer: undefined as 'p1' | 'p2' | undefined,
    goalTimer: 0,
    pts: [] as { x: number; y: number; vx: number; vy: number; r: number; col: string; life: number; dec: number }[],
    lastFrame: 0,
  })

  const [screen, setScreen] = useState<'lobby' | 'waiting' | 'game'>('lobby')
  const [isHost, setIsHost] = useState(false)
  const [roomCode, setRoomCode] = useState('')
  const [joinInput, setJoinInput] = useState('')
  const [statusMsg, setStatusMsg] = useState('')
  const [copied, setCopied] = useState(false)

  // ── Reset positions ─────────────────────────────────────────
  function resetPositions() {
    const g = gameRef.current
    g.ball = { x: FX + FW / 2, y: FY + FH / 2, vx: (Math.random() - 0.5) * 2.5, vy: (Math.random() - 0.5) * 1.5 }
    g.p1 = { x: FX + FW * 0.22, y: FY + FH / 2, vx: 0, vy: 0 }
    g.p2 = { x: FX + FW * 0.78, y: FY + FH / 2, vx: 0, vy: 0 }
  }

  // ── Kick collision ──────────────────────────────────────────
  function kickBall(px: number, py: number, pvx: number, pvy: number, pr: number, b: { x: number; y: number; vx: number; vy: number }) {
    const dx = b.x - px, dy = b.y - py, d = hypot(dx, dy)
    if (d < pr + 11) {
      const [nx, ny] = norm(dx, dy)
      const ov = pr + 11 - d; b.x += nx * ov; b.y += ny * ov
      const spd = Math.max(6, hypot(pvx, pvy) * 2.2 + 5.5)
      b.vx = nx * spd + pvx * 0.35; b.vy = ny * spd + pvy * 0.35
      sndKick()
    }
  }

  function burst(x: number, y: number, col: string) {
    const g = gameRef.current
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * Math.PI * 2, s = 4 + Math.random() * 8
      g.pts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 2 + Math.random() * 4, col, life: 1, dec: 0.018 + Math.random() * 0.018 })
    }
  }

  // ── Host physics tick ───────────────────────────────────────
  function physicsTick(dt: number) {
    const g = gameRef.current
    if (g.phase === 'goal') {
      g.goalTimer -= dt
      g.pts.forEach(p => { p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.vy += 0.18 * dt * 60; p.life -= p.dec * dt * 60 })
      g.pts = g.pts.filter(p => p.life > 0)
      if (g.goalTimer <= 0) { g.phase = 'playing'; resetPositions() }
      return
    }
    if (g.phase !== 'playing') return

    g.timer = Math.max(0, g.timer - dt)
    if (g.timer === 0) { g.phase = 'over'; sndWhistle(); return }

    // P1 (host) input
    const K = keysRef.current
    let p1x = 0, p1y = 0
    if (K['KeyW'] || K['ArrowUp']) p1y -= 1
    if (K['KeyS'] || K['ArrowDown']) p1y += 1
    if (K['KeyA'] || K['ArrowLeft']) p1x -= 1
    if (K['KeyD'] || K['ArrowRight']) p1x += 1
    if (p1x || p1y) { const [nx, ny] = norm(p1x, p1y); g.p1.vx += nx * 4.6 * 0.32; g.p1.vy += ny * 4.6 * 0.32 }
    const p1s = hypot(g.p1.vx, g.p1.vy)
    if (p1s > 4.6) { g.p1.vx = g.p1.vx / p1s * 4.6; g.p1.vy = g.p1.vy / p1s * 4.6 }
    g.p1.vx *= 0.8; g.p1.vy *= 0.8
    g.p1.x = clamp(g.p1.x + g.p1.vx * dt * 60, FX + 17, FX + FW - 17)
    g.p1.y = clamp(g.p1.y + g.p1.vy * dt * 60, FY + 17, FY + FH - 17)

    // P2 (guest) input
    const { dx: p2dx, dy: p2dy } = guestInputRef.current
    if (p2dx || p2dy) { const [nx, ny] = norm(p2dx, p2dy); g.p2.vx += nx * 4.6 * 0.32; g.p2.vy += ny * 4.6 * 0.32 }
    const p2s = hypot(g.p2.vx, g.p2.vy)
    if (p2s > 4.6) { g.p2.vx = g.p2.vx / p2s * 4.6; g.p2.vy = g.p2.vy / p2s * 4.6 }
    g.p2.vx *= 0.8; g.p2.vy *= 0.8
    g.p2.x = clamp(g.p2.x + g.p2.vx * dt * 60, FX + 17, FX + FW - 17)
    g.p2.y = clamp(g.p2.y + g.p2.vy * dt * 60, FY + 17, FY + FH - 17)

    // Separate players
    const pd = hypot(g.p1.x - g.p2.x, g.p1.y - g.p2.y)
    if (pd < 34) {
      const [nx, ny] = norm(g.p1.x - g.p2.x, g.p1.y - g.p2.y), ov = (34 - pd) / 2
      g.p1.x += nx * ov; g.p1.y += ny * ov; g.p2.x -= nx * ov; g.p2.y -= ny * ov
    }

    // Ball
    g.ball.x += g.ball.vx * dt * 60; g.ball.y += g.ball.vy * dt * 60
    g.ball.vx *= Math.pow(0.984, dt * 60); g.ball.vy *= Math.pow(0.984, dt * 60)

    // Goal check before wall bounce
    const inGY = g.ball.y > GY && g.ball.y < GY + GH
    if (g.ball.x - 11 < FX && inGY) { // P2 scores in P1's left goal
      g.score.p2++; g.phase = 'goal'; g.goalTimer = 2.6; g.scorer = 'p2'
      burst(FX - GW / 2, GY + GH / 2, '#4895ef'); burst(FX + FW / 2, FY + FH / 2, '#f4c430')
      sndGoal(); return
    }
    if (g.ball.x + 11 > FX + FW && inGY) { // P1 scores in P2's right goal
      g.score.p1++; g.phase = 'goal'; g.goalTimer = 2.6; g.scorer = 'p1'
      burst(FX + FW + GW / 2, GY + GH / 2, '#e63946'); burst(FX + FW / 2, FY + FH / 2, '#f4c430')
      sndGoal(); return
    }

    // Wall bounce
    if (g.ball.y - 11 < FY) { g.ball.y = FY + 11; g.ball.vy = Math.abs(g.ball.vy) * 0.72; if (Math.abs(g.ball.vy) > 1.5) sndWall() }
    if (g.ball.y + 11 > FY + FH) { g.ball.y = FY + FH - 11; g.ball.vy = -Math.abs(g.ball.vy) * 0.72; if (Math.abs(g.ball.vy) > 1.5) sndWall() }
    if (!inGY) {
      if (g.ball.x - 11 < FX) { g.ball.x = FX + 11; g.ball.vx = Math.abs(g.ball.vx) * 0.72; if (Math.abs(g.ball.vx) > 1.5) sndWall() }
      if (g.ball.x + 11 > FX + FW) { g.ball.x = FX + FW - 11; g.ball.vx = -Math.abs(g.ball.vx) * 0.72; if (Math.abs(g.ball.vx) > 1.5) sndWall() }
    }

    kickBall(g.p1.x, g.p1.y, g.p1.vx, g.p1.vy, 17, g.ball)
    kickBall(g.p2.x, g.p2.y, g.p2.vx, g.p2.vy, 17, g.ball)

    g.pts.forEach(p => { p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.vy += 0.12 * dt * 60; p.life -= p.dec * dt * 60 })
    g.pts = g.pts.filter(p => p.life > 0)
  }

  // ── Render ──────────────────────────────────────────────────
  function render(roomCode: string, isHost: boolean) {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const g = gameRef.current
    ctx.clearRect(0, 0, CW, CH)
    drawField(ctx)

    // Particles
    g.pts.forEach(p => { ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill() })
    ctx.globalAlpha = 1

    drawEntity(ctx, g.p1.x, g.p1.y, 17, '#e63946', '#f09098', '1')
    drawEntity(ctx, g.p2.x, g.p2.y, 17, '#4895ef', '#90bff8', '2')
    drawBall(ctx, g.ball.x, g.ball.y)
    drawHUD(ctx, g.score, g.timer, isHost, roomCode)

    // Overlays
    if (g.phase === 'goal') {
      ctx.fillStyle = 'rgba(8,12,18,0.55)'; ctx.fillRect(0, HUD, CW, CH - HUD)
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      const isMyGoal = (isHost && g.scorer === 'p1') || (!isHost && g.scorer === 'p2')
      ctx.font = 'bold 60px -apple-system,sans-serif'
      ctx.fillStyle = g.scorer === 'p1' ? '#e63946' : '#4895ef'; ctx.fillText('GOAL!', CW / 2, CH / 2 - 18)
      ctx.font = '20px -apple-system,sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.75)'
      ctx.fillText(isMyGoal ? 'You scored! 🎉' : 'They scored!', CW / 2, CH / 2 + 30)
    }

    if (g.phase === 'over') {
      ctx.fillStyle = 'rgba(8,12,18,0.92)'; ctx.fillRect(0, 0, CW, CH)
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = 'bold 36px -apple-system,sans-serif'; ctx.fillStyle = '#f4c430'; ctx.fillText('FULL TIME', CW / 2, CH / 2 - 78)
      ctx.font = 'bold 72px "Courier New",monospace'
      ctx.fillStyle = '#e63946'; ctx.fillText(String(g.score.p1), CW / 2 - 58, CH / 2 - 8)
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.font = 'bold 44px "Courier New",monospace'; ctx.fillText(':', CW / 2, CH / 2 - 8)
      ctx.fillStyle = '#4895ef'; ctx.font = 'bold 72px "Courier New",monospace'; ctx.fillText(String(g.score.p2), CW / 2 + 58, CH / 2 - 8)
      const myScore = isHost ? g.score.p1 : g.score.p2
      const oppScore = isHost ? g.score.p2 : g.score.p1
      const res = myScore > oppScore ? '🏆 You Win!' : oppScore > myScore ? 'You Lose' : "It's a Draw!"
      ctx.font = 'bold 26px -apple-system,sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillText(res, CW / 2, CH / 2 + 58)
    }
  }

  // ── Setup channel ────────────────────────────────────────────
  function setupChannel(code: string, host: boolean) {
    const supabase = createClient()
    const ch = supabase.channel(`soccer-room-${code}`, { config: { broadcast: { self: false, ack: false } } })

    if (host) {
      ch.on('broadcast', { event: 'guest-joined' }, () => {
        setStatusMsg('Opponent connected! Starting...')
        setTimeout(() => {
          setScreen('game')
          sndWhistle()
          ch.send({ type: 'broadcast', event: 'start', payload: {} })
        }, 1000)
      })
      ch.on('broadcast', { event: 'input' }, ({ payload }: { payload: { dx: number; dy: number } }) => {
        guestInputRef.current = payload
      })
    } else {
      ch.on('broadcast', { event: 'start' }, () => {
        setScreen('game')
        sndWhistle()
      })
      ch.on('broadcast', { event: 'state' }, ({ payload }: { payload: NetState }) => {
        remoteStateRef.current = payload
        // Apply sound cues
        const prev = gameRef.current
        if (payload.phase === 'goal' && prev.phase !== 'goal') sndGoal()
        // Sync game ref
        gameRef.current.ball = payload.ball
        gameRef.current.p1 = { ...gameRef.current.p1, ...payload.p1 }
        gameRef.current.p2 = { ...gameRef.current.p2, ...payload.p2 }
        gameRef.current.score = payload.score
        gameRef.current.timer = payload.timer
        gameRef.current.phase = payload.phase
        gameRef.current.scorer = payload.scorer
        gameRef.current.pts = payload.pts
      })
    }

    ch.subscribe(status => {
      if (status === 'SUBSCRIBED' && !host) {
        ch.send({ type: 'broadcast', event: 'guest-joined', payload: {} })
        setStatusMsg('Connected! Waiting for host to start...')
      }
    })

    channelRef.current = ch
    return ch
  }

  // ── Create room ──────────────────────────────────────────────
  function createRoom() {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase()
    setRoomCode(code); setIsHost(true)
    setStatusMsg('Waiting for opponent to join...')
    setScreen('waiting')
    resetPositions()
    setupChannel(code, true)
  }

  // ── Join room ────────────────────────────────────────────────
  function joinRoom() {
    const code = joinInput.trim().toUpperCase()
    if (code.length < 4) return
    setRoomCode(code); setIsHost(false)
    setStatusMsg('Connecting to room...')
    setScreen('waiting')
    setupChannel(code, false)
  }

  // ── Game loop ────────────────────────────────────────────────
  useEffect(() => {
    if (screen !== 'game') return
    const canvas = canvasRef.current
    if (!canvas) return

    const K = keysRef.current
    const onKeyDown = (e: KeyboardEvent) => {
      K[e.code] = true
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
    }
    const onKeyUp = (e: KeyboardEvent) => { K[e.code] = false }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)

    let last = performance.now()
    const loop = (ts: number) => {
      const dt = Math.min((ts - last) / 1000, 0.05); last = ts
      if (isHost) {
        physicsTick(dt)
      } else {
        // Guest sends input
        let dx = 0, dy = 0
        if (K['KeyW'] || K['ArrowUp']) dy -= 1
        if (K['KeyS'] || K['ArrowDown']) dy += 1
        if (K['KeyA'] || K['ArrowLeft']) dx -= 1
        if (K['KeyD'] || K['ArrowRight']) dx += 1
        if (channelRef.current) {
          channelRef.current.send({ type: 'broadcast', event: 'input', payload: { dx, dy } })
        }
      }
      render(roomCode, isHost)
      rafRef.current = requestAnimationFrame(loop)
    }
    rafRef.current = requestAnimationFrame(loop)

    // Host broadcasts state at 30fps
    if (isHost) {
      tickRef.current = setInterval(() => {
        const g = gameRef.current
        channelRef.current?.send({
          type: 'broadcast', event: 'state',
          payload: {
            ball: g.ball, p1: { x: g.p1.x, y: g.p1.y }, p2: { x: g.p2.x, y: g.p2.y },
            score: g.score, timer: g.timer, phase: g.phase, scorer: g.scorer, pts: g.pts,
          } as NetState,
        })
      }, TICK)
    }

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      cancelAnimationFrame(rafRef.current)
      if (tickRef.current) clearInterval(tickRef.current)
    }
  }, [screen, isHost, roomCode])

  // Cleanup channel on unmount
  useEffect(() => {
    return () => {
      if (channelRef.current) {
        createClient().removeChannel(channelRef.current)
      }
    }
  }, [])

  // ── Canvas resize ────────────────────────────────────────────
  useEffect(() => {
    function resize() {
      const canvas = canvasRef.current
      if (!canvas) return
      const s = Math.min((window.innerWidth - 16) / CW, (window.innerHeight - 60) / CH, 1.15)
      canvas.style.width = CW * s + 'px'
      canvas.style.height = CH * s + 'px'
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [screen])

  const copyCode = () => {
    navigator.clipboard.writeText(roomCode)
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  // ── Render UI ─────────────────────────────────────────────────
  if (screen === 'lobby') return (
    <div className="min-h-screen bg-[#080c12] flex items-center justify-center">
      <div className="w-full max-w-sm">
        <h1 className="text-4xl font-bold text-center text-yellow-400 mb-2">⚽ Kickoff</h1>
        <p className="text-center text-white/40 text-sm mb-10">Online Multiplayer</p>

        <div className="space-y-3">
          <button
            onClick={createRoom}
            className="w-full bg-[#e63946] hover:bg-[#c5303c] text-white font-semibold py-3 rounded-xl transition-colors"
          >
            Create Room
          </button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-[#080c12] px-3 text-white/30 text-xs">or join existing</span>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              value={joinInput}
              onChange={e => setJoinInput(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === 'Enter' && joinRoom()}
              placeholder="ROOM CODE"
              maxLength={8}
              className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white font-mono text-sm uppercase tracking-widest placeholder:text-white/20 focus:outline-none focus:border-[#4895ef]/60"
            />
            <button
              onClick={joinRoom}
              className="bg-[#4895ef] hover:bg-[#3a7fd4] text-white font-semibold px-5 rounded-xl transition-colors"
            >
              Join
            </button>
          </div>
        </div>

        <p className="text-center text-white/20 text-xs mt-8">
          Controls: WASD or ↑←↓→ · Touch ball to kick
        </p>
      </div>
    </div>
  )

  if (screen === 'waiting') return (
    <div className="min-h-screen bg-[#080c12] flex items-center justify-center">
      <div className="text-center">
        {isHost && (
          <>
            <p className="text-white/50 text-sm mb-2">Share this code with your opponent</p>
            <div className="flex items-center gap-3 justify-center mb-4">
              <span className="text-5xl font-mono font-bold tracking-widest text-yellow-400">{roomCode}</span>
              <button onClick={copyCode} className="text-white/40 hover:text-white/80 text-sm transition-colors">
                {copied ? '✓ Copied' : 'Copy'}
              </button>
            </div>
          </>
        )}
        <div className="flex items-center justify-center gap-2 text-white/50">
          <div className="w-2 h-2 rounded-full bg-yellow-400 animate-bounce" style={{ animationDelay: '0ms' }} />
          <div className="w-2 h-2 rounded-full bg-yellow-400 animate-bounce" style={{ animationDelay: '150ms' }} />
          <div className="w-2 h-2 rounded-full bg-yellow-400 animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
        <p className="text-white/40 text-sm mt-3">{statusMsg}</p>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#080c12] flex flex-col items-center justify-center overflow-hidden">
      <canvas
        ref={canvasRef}
        width={CW}
        height={CH}
        className="rounded-md"
        style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.06), 0 24px 80px rgba(0,0,0,0.9)' }}
      />
      <div className="mt-2.5 flex gap-5 text-white/25 text-[11px] tracking-widest uppercase">
        <span>You are <span className={isHost ? 'text-[#e63946]' : 'text-[#4895ef]'}>{isHost ? 'Red (P1)' : 'Blue (P2)'}</span></span>
        <span>WASD / Arrows to move</span>
        <span>Touch ball to kick</span>
      </div>
    </div>
  )
}
