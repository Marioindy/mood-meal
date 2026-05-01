'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { MOODS, BUDGETS, TIMES, MOTIVES, ACCENT_COLORS, MEALS, type Meal } from './data/meals';
import { MOOD_PICKS } from './data/mood-picks';

// Pre-computed indexes — built once at module load
const MOOD_INDEX = new Map<string, Meal[]>();
const MEAL_NAMES_LC: string[] = new Array(MEALS.length);
for (let i = 0; i < MEALS.length; i++) {
  const meal = MEALS[i];
  MEAL_NAMES_LC[i] = meal.n.toLowerCase();
  if (!MOOD_INDEX.has(meal.m)) MOOD_INDEX.set(meal.m, []);
  MOOD_INDEX.get(meal.m)!.push(meal);
}
const MAX_RESULTS = 60;

// ── Types ────────────────────────────────────────────────────────────────────
type MoodId = string | null;

// ── Mood Picks moods (richer sub-labels) ────────────────────────────────────
const MP_MOODS = [
  { id: 'happy',     label: 'Happy',     icon: '😄', sub: 'Joy & celebration',       color: '#ffe600', grad: '135deg,#ffe600,#ff9500' },
  { id: 'sad',       label: 'Sad',       icon: '😢', sub: 'Comfort & warmth',        color: '#00f5ff', grad: '135deg,#1a6b8a,#0d3d52' },
  { id: 'stressed',  label: 'Stressed',  icon: '😤', sub: 'Calm & soothe',           color: '#ff2d78', grad: '135deg,#8b0038,#3d0020' },
  { id: 'romantic',  label: 'Romantic',  icon: '🥰', sub: 'Date night worthy',       color: '#ff2d78', grad: '135deg,#ff2d78,#8b0038' },
  { id: 'angry',     label: 'Angry',     icon: '😠', sub: 'Release & reset',         color: '#ff2200', grad: '135deg,#ff2200,#8b0000' },
  { id: 'anxious',   label: 'Anxious',   icon: '😰', sub: 'Ground & calm',           color: '#00ff88', grad: '135deg,#006633,#003319' },
  { id: 'cozy',      label: 'Cozy',      icon: '🤗', sub: 'Stay-in comfort',         color: '#ffaa00', grad: '135deg,#ffaa00,#8b5500' },
  { id: 'excited',   label: 'Excited',   icon: '🤩', sub: 'Bold & adventurous',      color: '#ff6600', grad: '135deg,#ff6600,#cc3300' },
  { id: 'bored',     label: 'Bored',     icon: '😑', sub: 'Break the routine',       color: '#8888aa', grad: '135deg,#5555aa,#222244' },
  { id: 'nostalgic', label: 'Nostalgic', icon: '🥹', sub: 'Taste of the past',       color: '#aa88ff', grad: '135deg,#6644aa,#2d1a66' },
  { id: 'lonely',    label: 'Lonely',    icon: '🌧️', sub: 'Solo ritual',             color: '#6699ff', grad: '135deg,#2244aa,#0d1a55' },
  { id: 'confident', label: 'Confident', icon: '😎', sub: 'Power & ambition',        color: '#00ff88', grad: '135deg,#00aa55,#005522' },
  { id: 'creative',  label: 'Creative',  icon: '🎨', sub: 'Edible artistry',         color: '#ff6600', grad: '135deg,#ff6600,#cc0066' },
  { id: 'healthy',   label: 'Healthy',   icon: '💪', sub: 'Fuel your body',          color: '#00ff88', grad: '135deg,#00cc66,#006633' },
  { id: 'tired',     label: 'Tired',     icon: '😴', sub: 'Low effort, big comfort', color: '#bf00ff', grad: '135deg,#6600aa,#330055' },
  { id: 'hungry',    label: 'Starving',  icon: '🤤', sub: 'Maximum filling',         color: '#ff2d78', grad: '135deg,#ff2d78,#8b0038' },
];

// ── Component ─────────────────────────────────────────────────────────────────
export default function MoodMealPage() {
  // Main filter state
  const [selectedMood, setSelectedMood] = useState<MoodId>(null);
  const [selectedBudget, setSelectedBudget] = useState<number | null>(null);
  const [selectedTime, setSelectedTime] = useState<number | null>(null);
  const [selectedMotive, setSelectedMotive] = useState<number | null>(null);

  // Results
  const [results, setResults] = useState<Meal[]>([]);
  const [displayedResults, setDisplayedResults] = useState<Meal[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  // CWWYH (Cook With What You Have)
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [ingInput, setIngInput] = useState('');

  // Modal (recipe detail)
  const [modal, setModal] = useState<{ meal: Meal; accent: string } | null>(null);

  // Toast
  const [toast, setToast] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Mood Picks overlay
  const [mpOpen, setMpOpen] = useState(false);
  const [mpView, setMpView] = useState<'grid' | 'results'>('grid');
  const [mpMood, setMpMood] = useState<string | null>(null);

  const resultsRef = useRef<HTMLDivElement>(null);

  // ── Toast helper ──────────────────────────────────────────────────────────
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setToastVisible(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastVisible(false), 2200);
  }, []);

  // ── Main find logic ───────────────────────────────────────────────────────
  const find = useCallback(() => {
    const pool = selectedMood ? (MOOD_INDEX.get(selectedMood) ?? []) : MEALS;
    const filtered: Meal[] = [];
    for (const m of pool) {
      if (
        (selectedBudget === null || m.b === selectedBudget) &&
        (selectedTime   === null || m.t === selectedTime) &&
        (selectedMotive === null || m.v === selectedMotive)
      ) {
        filtered.push(m);
        if (filtered.length >= MAX_RESULTS) break;
      }
    }
    setResults(filtered);
    setDisplayedResults(filtered);
    setHasSearched(true);
  }, [selectedMood, selectedBudget, selectedTime, selectedMotive]);

  const surprise = useCallback(() => {
    const rm = MOODS[Math.floor(Math.random() * MOODS.length)];
    const rb = Math.floor(Math.random() * 4);
    const rt = Math.floor(Math.random() * 2);
    setSelectedMood(rm.id);
    setSelectedBudget(rb);
    setSelectedTime(rt);
    setSelectedMotive(null);
    const pool = MOOD_INDEX.get(rm.id) ?? [];
    const filtered = pool.filter(m => m.b === rb && m.t === rt).slice(0, MAX_RESULTS);
    setResults(filtered);
    setDisplayedResults(filtered);
    setHasSearched(true);
    showToast('🎲 SURPRISE GENERATED');
  }, [showToast]);

  const shuffle = useCallback(() => {
    if (!displayedResults.length) return;
    setDisplayedResults(prev => [...prev].sort(() => Math.random() - 0.5));
    showToast('✦ RESHUFFLED');
  }, [displayedResults, showToast]);

  // ── CWWYH logic ───────────────────────────────────────────────────────────
  const addIngredient = useCallback(() => {
    const val = ingInput.trim().toLowerCase();
    if (!val || ingredients.includes(val)) { setIngInput(''); return; }
    setIngredients(prev => [...prev, val]);
    setIngInput('');
  }, [ingInput, ingredients]);

  const removeIngredient = useCallback((i: number) => {
    setIngredients(prev => prev.filter((_, idx) => idx !== i));
  }, []);

  const runCWWYH = useCallback(() => {
    if (!ingredients.length) return;
    const scored: { meal: Meal; score: number }[] = [];
    for (let i = 0; i < MEALS.length; i++) {
      let score = 0;
      const name = MEAL_NAMES_LC[i];
      for (const ing of ingredients) {
        if (name.includes(ing)) score += 3;
      }
      if (score > 0) scored.push({ meal: MEALS[i], score });
    }
    scored.sort((a, b) => b.score - a.score);
    const hasFilter = selectedMood || selectedBudget !== null || selectedTime !== null || selectedMotive !== null;
    const moodFiltered = hasFilter
      ? scored.filter(x =>
          (!selectedMood || x.meal.m === selectedMood) &&
          (selectedBudget === null || x.meal.b === selectedBudget) &&
          (selectedTime   === null || x.meal.t === selectedTime) &&
          (selectedMotive === null || x.meal.v === selectedMotive)
        )
      : scored;
    const top = (moodFiltered.length > 0 ? moodFiltered : scored).slice(0, 60).map(x => x.meal);
    setResults(top);
    setDisplayedResults(top);
    setHasSearched(true);
    showToast('🥗 ' + top.length + ' MATCHES FOUND');
    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  }, [ingredients, selectedMood, selectedBudget, selectedTime, selectedMotive, showToast]);

  // ── Keyboard close modal ──────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setModal(null); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // ── Mood Picks open/close ─────────────────────────────────────────────────
  const openMoodPicks = () => { setMpOpen(true); setMpView('grid'); setMpMood(null); };
  const closeMoodPicks = () => setMpOpen(false);
  const mpSelectMood = (id: string) => { setMpMood(id); setMpView('results'); };
  const mpBack = () => setMpView('grid');

  const mpData = mpMood ? MOOD_PICKS[mpMood] : null;

  // ── Derived accent for mood ───────────────────────────────────────────────
  const activeMoodColor = selectedMood ? MOODS.find(m => m.id === selectedMood)?.color : null;

  return (
    <>
      {/* ── Ambient orbs ─────────────────────────────────────────── */}
      <div style={{ position: 'fixed', borderRadius: '50%', filter: 'blur(80px)', pointerEvents: 'none', zIndex: 0, opacity: 0.12, width: 500, height: 500, background: 'var(--pu)', top: -200, left: -100 }} />
      <div style={{ position: 'fixed', borderRadius: '50%', filter: 'blur(80px)', pointerEvents: 'none', zIndex: 0, opacity: 0.12, width: 400, height: 400, background: 'var(--pk)', bottom: -150, right: -100 }} />

      {/* ── Toast ────────────────────────────────────────────────── */}
      <div style={{
        position: 'fixed', bottom: 30, left: '50%',
        transform: `translateX(-50%) translateY(${toastVisible ? 0 : 100}px)`,
        background: 'var(--bg2)', border: '1px solid var(--gr)', color: 'var(--gr)',
        fontFamily: "'Orbitron', monospace", fontSize: '.7rem', letterSpacing: 2,
        padding: '12px 24px', borderRadius: 40, boxShadow: '0 0 30px -4px var(--gr)',
        transition: 'transform .4s', zIndex: 2000,
      }}>{toast}</div>

      {/* ── Mood Picks Full-screen Overlay ───────────────────────── */}
      <div style={{
        position: 'fixed', inset: 0, background: 'var(--bg)', zIndex: 500, overflowY: 'auto',
        opacity: mpOpen ? 1 : 0, pointerEvents: mpOpen ? 'all' : 'none',
        transition: 'opacity .4s ease', display: 'flex', flexDirection: 'column',
      }}>
        <button onClick={closeMoodPicks} style={{
          position: 'fixed', top: 20, left: 20, zIndex: 600,
          background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.12)',
          borderRadius: 12, padding: '8px 16px', fontFamily: "'Orbitron', monospace",
          fontSize: '.65rem', letterSpacing: 2, color: 'var(--td)', cursor: 'pointer',
        }}>← Back to MoodMeal</button>

        {/* Mood Picks — landing grid */}
        {mpView === 'grid' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', padding: '60px 20px 40px', maxWidth: 860, margin: '0 auto', width: '100%' }}>
            <div style={{ fontFamily: "'Orbitron', monospace", fontSize: 'clamp(1.8rem,5vw,3rem)', fontWeight: 900, background: 'linear-gradient(135deg,var(--ye),var(--or),var(--pk))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text', textAlign: 'center', marginBottom: 10, letterSpacing: 2 }}>✦ Mood Picks</div>
            <div style={{ fontSize: '1.1rem', color: 'var(--td)', textAlign: 'center', marginBottom: 48, letterSpacing: 1 }}>What are you feeling right now? Get cravings-first recommendations — no filters, no budgets, just food that matches your mood.</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 14, width: '100%', marginBottom: 40 }}>
              {MP_MOODS.map(m => (
                <button key={m.id} onClick={() => mpSelectMood(m.id)} style={{
                  borderRadius: 20, padding: '22px 12px', cursor: 'pointer', transition: 'all .3s ease',
                  textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
                  border: mpMood === m.id ? `1px solid ${m.color}` : '1px solid rgba(255,255,255,.08)',
                  background: `linear-gradient(${m.grad})`,
                  boxShadow: mpMood === m.id ? `0 0 30px -4px ${m.color}` : 'none',
                }}>
                  <span style={{ fontSize: '2.4rem', lineHeight: 1 }}>{m.icon}</span>
                  <span style={{ fontFamily: "'Orbitron', monospace", fontSize: '.6rem', letterSpacing: 3, textTransform: 'uppercase', color: '#fff', fontWeight: 700 }}>{m.label}</span>
                  <span style={{ fontSize: '.75rem', color: 'var(--td)', textAlign: 'center', lineHeight: 1.3 }}>{m.sub}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Mood Picks — results */}
        {mpView === 'results' && mpData && (
          <div style={{ display: 'flex', flexDirection: 'column', width: '100%', maxWidth: 960, margin: '0 auto', padding: '80px 20px 60px' }}>
            <div style={{ textAlign: 'center', marginBottom: 48 }}>
              <span style={{ fontSize: '4rem', display: 'block', marginBottom: 16, animation: 'popIn .5s cubic-bezier(.16,1,.3,1)' }}>{mpData.icon}</span>
              <div style={{ fontFamily: "'Orbitron', monospace", fontSize: 'clamp(1.6rem,4vw,2.4rem)', fontWeight: 900, marginBottom: 8, color: mpData.color }}>{mpData.headline}</div>
              <div style={{ fontSize: '1rem', color: 'var(--td)', letterSpacing: 2 }}>{mpData.subtitle}</div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 20, marginBottom: 48 }}>
              {mpData.picks.map((p, i) => (
                <div key={i} style={{
                  borderRadius: 24, padding: 24, position: 'relative', overflow: 'hidden',
                  border: '1px solid rgba(255,255,255,.08)', background: 'var(--ca)',
                  transition: 'all .35s ease', animationDelay: `${i * 0.07}s`,
                  cursor: 'default',
                }}>
                  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg,${mpData.color},transparent)` }} />
                  <span style={{ fontSize: '2.8rem', display: 'block', marginBottom: 14, lineHeight: 1 }}>{p.e}</span>
                  <div style={{ fontFamily: "'Orbitron', monospace", fontSize: '.88rem', fontWeight: 700, color: '#fff', marginBottom: 10, lineHeight: 1.35 }}>{p.n}</div>
                  <div style={{ fontSize: '.9rem', color: 'var(--td)', lineHeight: 1.55, marginBottom: 14 }}>{p.why}</div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', borderRadius: 20, border: `1px solid ${mpData.color}`, background: 'rgba(255,255,255,.04)', fontSize: '.7rem', fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: mpData.color }}>✦ {p.vibe}</div>
                </div>
              ))}
            </div>
            <button onClick={mpBack} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              padding: '14px 28px', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.1)',
              borderRadius: 30, fontFamily: "'Orbitron', monospace", fontSize: '.65rem', letterSpacing: 3,
              textTransform: 'uppercase', color: 'var(--td)', cursor: 'pointer', margin: '0 auto',
            }}>← Try a different mood</button>
          </div>
        )}
      </div>

      {/* ── Recipe Modal ─────────────────────────────────────────── */}
      <div onClick={(e) => { if (e.target === e.currentTarget) setModal(null); }} style={{
        position: 'fixed', inset: 0, background: 'rgba(4,4,16,.95)',
        zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
        opacity: modal ? 1 : 0, pointerEvents: modal ? 'all' : 'none', transition: 'opacity .3s',
      }}>
        {modal && (
          <div style={{ background: '#0c0c1e', border: '1px solid rgba(255,255,255,.1)', borderRadius: 28, maxWidth: 640, width: '100%', maxHeight: '88vh', overflowY: 'auto', position: 'relative', animation: 'mIn .35s cubic-bezier(.16,1,.3,1)' }}>
            <div style={{ padding: '28px 28px 0', position: 'relative' }}>
              <button onClick={() => setModal(null)} style={{
                position: 'absolute', top: 20, right: 20, background: 'rgba(255,255,255,.06)',
                border: '1px solid rgba(255,255,255,.1)', borderRadius: '50%', width: 38, height: 38,
                fontSize: '1rem', cursor: 'pointer', color: 'var(--td)', display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>✕</button>
              <span style={{ fontSize: '3.2rem', display: 'block', marginBottom: 14, lineHeight: 1 }}>{modal.meal.e}</span>
              <div style={{ fontFamily: "'Orbitron', monospace", fontSize: '1.05rem', fontWeight: 700, color: '#fff', lineHeight: 1.35, marginBottom: 14, paddingRight: 48 }}>{modal.meal.n}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 24 }}>
                <span style={{ fontSize: '.68rem', fontWeight: 600, letterSpacing: 1, padding: '3px 9px', borderRadius: 12, border: '1px solid var(--gr)', color: 'var(--gr)', background: 'rgba(0,255,136,.08)' }}>{BUDGETS[modal.meal.b]}</span>
                <span style={{ fontSize: '.68rem', fontWeight: 600, letterSpacing: 1, padding: '3px 9px', borderRadius: 12, border: '1px solid var(--cy)', color: 'var(--cy)', background: 'rgba(0,245,255,.08)' }}>{TIMES[modal.meal.t]}</span>
                <span style={{ fontSize: '.68rem', fontWeight: 600, letterSpacing: 1, padding: '3px 9px', borderRadius: 12, border: '1px solid var(--pu)', color: 'var(--pu)', background: 'rgba(191,0,255,.08)' }}>{MOTIVES[modal.meal.v]}</span>
              </div>
            </div>
            <div style={{ height: 1, background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.08),transparent)', margin: '0 28px' }} />
            <div style={{ padding: '24px 28px 32px' }}>
              <div style={{ marginBottom: 24 }}>
                <div style={{ fontFamily: "'Orbitron', monospace", fontSize: '.65rem', letterSpacing: 4, textTransform: 'uppercase', color: 'var(--cy)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
                  Ingredients
                  <span style={{ flex: 1, height: 1, background: 'linear-gradient(90deg,rgba(0,245,255,.3),transparent)', display: 'block' }} />
                </div>
                <p style={{ fontSize: '.9rem', color: 'var(--td)', lineHeight: 1.6 }}>Full recipe details available — pair this with your recipe tool or search online for step-by-step instructions.</p>
              </div>
              <div style={{ background: 'linear-gradient(135deg,rgba(255,230,0,.06),rgba(255,102,0,.04))', border: '1px solid rgba(255,230,0,.2)', borderRadius: 14, padding: '16px 18px', display: 'flex', gap: 12 }}>
                <span style={{ fontSize: '1.3rem', flexShrink: 0 }}>💡</span>
                <span style={{ fontSize: '.9rem', color: 'rgba(255,230,0,.9)', lineHeight: 1.55 }}>Filter by budget, time, and motivation level to find meals you can make right now.</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Header ───────────────────────────────────────────────── */}
      <header style={{ textAlign: 'center', padding: '60px 20px 40px', position: 'relative', zIndex: 1 }}>
        <div style={{ fontFamily: "'Orbitron', monospace", fontSize: 'clamp(2rem,6vw,3.8rem)', fontWeight: 900, background: 'linear-gradient(135deg,var(--cy),var(--pk),var(--pu))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text', filter: 'drop-shadow(0 0 20px rgba(0,245,255,.4))', letterSpacing: 2 }}>🍽 MoodMeal</div>
        <div style={{ fontSize: '1.1rem', color: 'var(--td)', marginTop: 8, letterSpacing: 3, textTransform: 'uppercase' }}>Eat How You Feel</div>
      </header>

      {/* ── Main ─────────────────────────────────────────────────── */}
      <main style={{ position: 'relative', zIndex: 1, maxWidth: 960, margin: '0 auto', padding: '0 20px 60px' }}>

        {/* Mood Picks entry button */}
        <button onClick={openMoodPicks} style={{
          display: 'block', width: '100%', maxWidth: 360, margin: '0 auto 16px',
          padding: '16px 32px', fontFamily: "'Orbitron', monospace", fontSize: '.85rem', fontWeight: 700,
          letterSpacing: 3, textTransform: 'uppercase',
          background: 'linear-gradient(135deg,rgba(255,230,0,.15),rgba(255,102,0,.15))',
          color: 'var(--ye)', border: '1px solid var(--ye)', borderRadius: 40, cursor: 'pointer',
        }}>✦ Mood Picks — Cravings, not cooking</button>

        {/* Cook With What You Have */}
        <div style={{ background: 'linear-gradient(135deg,rgba(0,245,255,.04),rgba(191,0,255,.04))', border: '1px solid rgba(0,245,255,.15)', borderRadius: 24, padding: 28, marginBottom: 32 }}>
          <SectionTitle color="var(--gr)">Cook With What You Have</SectionTitle>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
            <input
              value={ingInput}
              onChange={e => setIngInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addIngredient()}
              placeholder="Type an ingredient (e.g. chicken, pasta, eggs...)"
              style={{ flex: 1, background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.12)', borderRadius: 12, padding: '12px 16px', color: 'var(--tx)', fontFamily: "'Rajdhani', sans-serif", fontSize: '1rem', outline: 'none' }}
            />
            <button onClick={addIngredient} style={{ padding: '12px 20px', background: 'rgba(0,245,255,.1)', border: '1px solid var(--cy)', borderRadius: 12, color: 'var(--cy)', fontFamily: "'Orbitron', monospace", fontSize: '.7rem', letterSpacing: 2, cursor: 'pointer', whiteSpace: 'nowrap' }}>+ ADD</button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, minHeight: 32, marginBottom: 16 }}>
            {ingredients.map((ing, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(0,255,136,.1)', border: '1px solid rgba(0,255,136,.3)', borderRadius: 20, padding: '5px 12px', fontSize: '.85rem', fontWeight: 600, color: 'var(--gr)' }}>
                {ing}
                <button onClick={() => removeIngredient(i)} style={{ background: 'none', border: 'none', color: 'var(--gr)', cursor: 'pointer', fontSize: '1rem', padding: 0, lineHeight: 1, opacity: .7 }}>×</button>
              </div>
            ))}
          </div>
          <button onClick={runCWWYH} disabled={ingredients.length === 0} style={{
            width: '100%', padding: 13, fontFamily: "'Orbitron', monospace", fontSize: '.75rem', fontWeight: 700,
            letterSpacing: 3, textTransform: 'uppercase',
            background: 'linear-gradient(135deg,rgba(0,255,136,.2),rgba(0,245,255,.2))',
            border: '1px solid var(--gr)', borderRadius: 14, color: 'var(--gr)', cursor: ingredients.length ? 'pointer' : 'not-allowed', opacity: ingredients.length ? 1 : .4,
          }}>🔍 FIND MEALS WITH THESE INGREDIENTS</button>
          <p style={{ fontSize: '.8rem', color: 'var(--td)', textAlign: 'center', marginTop: 10 }}>
            {ingredients.length === 0
              ? 'Add ingredients you have at home to find matching meals'
              : `${ingredients.length} ingredient${ingredients.length !== 1 ? 's' : ''} added — click Find to see matches`}
          </p>
        </div>

        {/* Mood grid */}
        <SectionTitle>How are you feeling?</SectionTitle>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(108px,1fr))', gap: 10, marginBottom: 32 }}>
          {MOODS.map(m => (
            <MoodButton
              key={m.id}
              mood={m}
              active={selectedMood === m.id}
              onClick={() => setSelectedMood(prev => prev === m.id ? null : m.id)}
            />
          ))}
        </div>

        <div style={{ height: 1, background: 'linear-gradient(90deg,transparent,var(--bd),transparent)', margin: '32px 0' }} />

        {/* Filter chips */}
        <SectionTitle>Refine your match</SectionTitle>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 32 }}>
          <FilterGroup label="💰 Budget" items={BUDGETS} type="bu" selected={selectedBudget} onSelect={i => setSelectedBudget(prev => prev === i ? null : i)} />
          <FilterGroup label="⏱ Time" items={TIMES} type="ti" selected={selectedTime} onSelect={i => setSelectedTime(prev => prev === i ? null : i)} />
          <FilterGroup label="⚡ Motivation" items={MOTIVES} type="mo" selected={selectedMotive} onSelect={i => setSelectedMotive(prev => prev === i ? null : i)} />
        </div>

        {/* Action buttons */}
        <button onClick={find} style={{ display: 'block', width: '100%', maxWidth: 360, margin: '0 auto 14px', padding: '18px 32px', fontFamily: "'Orbitron', monospace", fontSize: '1rem', fontWeight: 700, letterSpacing: 3, textTransform: 'uppercase', background: 'linear-gradient(135deg,var(--pk),var(--pu))', color: '#fff', border: 'none', borderRadius: 40, cursor: 'pointer', boxShadow: '0 0 30px -8px var(--pk)' }}>Find My Meal</button>
        <button onClick={surprise} style={{ display: 'block', width: '100%', maxWidth: 360, margin: '0 auto 32px', padding: '12px 32px', fontFamily: "'Orbitron', monospace", fontSize: '.7rem', fontWeight: 700, letterSpacing: 3, textTransform: 'uppercase', background: 'transparent', color: 'var(--ye)', border: '1px solid var(--ye)', borderRadius: 40, cursor: 'pointer' }}>🎲 Surprise Me</button>

        {/* Results */}
        <div ref={resultsRef}>
          {hasSearched && (
            <ResultsPanel
              meals={displayedResults}
              allMeals={results}
              selectedMood={selectedMood}
              onShuffle={shuffle}
              onOpenRecipe={(meal, accent) => setModal({ meal, accent })}
            />
          )}
        </div>
      </main>

      <style>{`
        @keyframes fu { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
        @keyframes mIn { from{opacity:0;transform:scale(.92) translateY(24px)} to{opacity:1;transform:scale(1) translateY(0)} }
        @keyframes popIn { from{transform:scale(0) rotate(-20deg);opacity:0} to{transform:scale(1) rotate(0deg);opacity:1} }
        @media(max-width:600px) {
          main > div[style*="repeat(3,1fr)"] { grid-template-columns: 1fr !important; }
        }
        button:hover { opacity: .9; }
      `}</style>
    </>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SectionTitle({ children, color = 'var(--cy)' }: { children: React.ReactNode; color?: string }) {
  return (
    <div style={{ fontFamily: "'Orbitron', monospace", fontSize: '.75rem', letterSpacing: 4, textTransform: 'uppercase', color, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
      {children}
      <span style={{ flex: 1, height: 1, background: `linear-gradient(90deg,${color},transparent)` }} />
    </div>
  );
}

function MoodButton({ mood, active, onClick }: {
  mood: { id: string; label: string; icon: string; color: string };
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button onClick={onClick} style={{
      background: active ? `rgba(${hexToRgb(mood.color)},.08)` : 'var(--ca)',
      border: `1px solid ${active ? mood.color : 'var(--bd)'}`,
      borderRadius: 16, padding: '16px 8px', cursor: 'pointer',
      textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7,
      boxShadow: active ? `0 0 20px -4px ${mood.color}` : 'none',
      transform: active ? 'translateY(-3px)' : 'none',
      transition: 'all .25s',
    }}>
      <span style={{ fontSize: '1.8rem' }}>{mood.icon}</span>
      <span style={{ fontFamily: "'Orbitron', monospace", fontSize: '.56rem', letterSpacing: 2, textTransform: 'uppercase', color: active ? mood.color : 'var(--td)' }}>{mood.label}</span>
    </button>
  );
}

function FilterGroup({ label, items, type, selected, onSelect }: {
  label: string;
  items: readonly string[];
  type: string;
  selected: number | null;
  onSelect: (i: number) => void;
}) {
  const chipColors: Record<string, { bg: string; border: string; text: string }> = {
    bu: { bg: 'rgba(255,45,120,.15)',   border: 'var(--pk)', text: 'var(--pk)' },
    ti: { bg: 'rgba(0,245,255,.12)',    border: 'var(--cy)', text: 'var(--cy)' },
    mo: { bg: 'rgba(191,0,255,.12)',    border: 'var(--pu)', text: 'var(--pu)' },
  };
  const c = chipColors[type];
  return (
    <div>
      <label style={{ fontFamily: "'Orbitron', monospace", fontSize: '.65rem', letterSpacing: 3, textTransform: 'uppercase', color: 'var(--pk)', display: 'block', marginBottom: 10 }}>{label}</label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {items.map((item, i) => (
          <button key={i} onClick={() => onSelect(i)} style={{
            padding: '6px 14px', borderRadius: 20, cursor: 'pointer',
            fontFamily: "'Rajdhani', sans-serif", fontSize: '.85rem', fontWeight: 600, letterSpacing: 1,
            background: selected === i ? c.bg : 'var(--ca)',
            border: `1px solid ${selected === i ? c.border : 'var(--bd)'}`,
            color: selected === i ? c.text : 'var(--td)',
            boxShadow: selected === i ? `0 0 12px -4px ${c.border}` : 'none',
            transition: 'all .2s',
          }}>{item}</button>
        ))}
      </div>
    </div>
  );
}

function ResultsPanel({ meals, allMeals, selectedMood, onShuffle, onOpenRecipe }: {
  meals: Meal[];
  allMeals: Meal[];
  selectedMood: MoodId;
  onShuffle: () => void;
  onOpenRecipe: (meal: Meal, accent: string) => void;
}) {
  const activeMood = selectedMood ? MOODS.find(m => m.id === selectedMood) : null;

  if (!meals.length) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--td)' }}>
        <div style={{ fontSize: '3rem', marginBottom: 16 }}>🌌</div>
        <div style={{ fontFamily: "'Orbitron', monospace", fontSize: '1rem', letterSpacing: 2, color: 'var(--pk)', marginBottom: 8 }}>No meals found</div>
        <p>Try adjusting your mood or filters.</p>
      </div>
    );
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div style={{ fontFamily: "'Orbitron', monospace", fontSize: '.7rem', letterSpacing: 2, color: 'var(--td)' }}>
          {meals.length} MEAL{meals.length !== 1 ? 'S' : ''} FOUND
          {activeMood ? ` · ${activeMood.icon} ${activeMood.label.toUpperCase()}` : ''}
        </div>
        <button onClick={onShuffle} style={{ background: 'transparent', border: '1px solid var(--bd)', borderRadius: 8, padding: '6px 14px', fontFamily: "'Orbitron', monospace", fontSize: '.6rem', letterSpacing: 2, color: 'var(--td)', cursor: 'pointer' }}>⟳ SHUFFLE</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: 16 }}>
        {meals.map((m, i) => {
          const accent = ACCENT_COLORS[i % ACCENT_COLORS.length];
          return (
            <MealCard key={i} meal={m} accent={accent} index={i} onOpenRecipe={() => onOpenRecipe(m, accent)} />
          );
        })}
      </div>
    </>
  );
}

function MealCard({ meal, accent, index, onOpenRecipe }: {
  meal: Meal;
  accent: string;
  index: number;
  onOpenRecipe: () => void;
}) {
  return (
    <div style={{
      background: 'var(--ca)', border: '1px solid var(--bd)', borderRadius: 20, padding: 20,
      position: 'relative', overflow: 'hidden', transition: 'all .3s',
      animation: 'fu .4s ease backwards', animationDelay: `${Math.min(index * 0.04, 0.6)}s`,
    }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: accent }} />
      <span style={{ fontSize: '2.2rem', marginBottom: 10, display: 'block' }}>{meal.e}</span>
      <div style={{ fontFamily: "'Orbitron', monospace", fontSize: '.84rem', fontWeight: 700, color: '#fff', marginBottom: 10, lineHeight: 1.3 }}>{meal.n}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 14 }}>
        <span style={{ fontSize: '.68rem', fontWeight: 600, letterSpacing: 1, padding: '3px 9px', borderRadius: 12, border: '1px solid var(--gr)', color: 'var(--gr)', background: 'rgba(0,255,136,.08)' }}>{BUDGETS[meal.b]}</span>
        <span style={{ fontSize: '.68rem', fontWeight: 600, letterSpacing: 1, padding: '3px 9px', borderRadius: 12, border: '1px solid var(--cy)', color: 'var(--cy)', background: 'rgba(0,245,255,.08)' }}>{TIMES[meal.t]}</span>
        <span style={{ fontSize: '.68rem', fontWeight: 600, letterSpacing: 1, padding: '3px 9px', borderRadius: 12, border: '1px solid var(--pu)', color: 'var(--pu)', background: 'rgba(191,0,255,.08)' }}>{MOTIVES[meal.v]}</span>
      </div>
      <button onClick={onOpenRecipe} style={{
        width: '100%', padding: '9px 12px', fontFamily: "'Orbitron', monospace", fontSize: '.58rem',
        letterSpacing: 2, textTransform: 'uppercase', background: 'rgba(255,255,255,.03)',
        border: '1px solid rgba(255,255,255,.12)', borderRadius: 10, color: 'var(--td)', cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, transition: 'all .25s',
      }}>📋 HOW TO MAKE IT</button>
    </div>
  );
}

// ── Utility ───────────────────────────────────────────────────────────────────
function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r},${g},${b}`;
}
