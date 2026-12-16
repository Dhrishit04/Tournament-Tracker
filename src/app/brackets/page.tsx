'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { motion } from 'framer-motion';
import { useData } from '@/hooks/use-data';
import { Trophy } from 'lucide-react';
import Image from 'next/image';
import { getImageUrl, cn } from '@/lib/utils';
import { useSeason } from '@/contexts/season-context';
import { Skeleton } from '@/components/ui/skeleton';
import { type Match, type Team } from '@/types';

// hovering a team lights up every node it appears in, i.e. its road through the bracket
type Hot = { hot: string | null; setHot: (id: string | null) => void };

function TeamRow({ team, score, isWinner, hot, setHot }: Readonly<{ team?: Team, score?: number, isWinner: boolean } & Hot>) {
  const lit = !!team && team.id === hot;
  return (
    <div
      onMouseEnter={() => team && setHot(team.id)}
      onMouseLeave={() => setHot(null)}
      className={cn(
        "flex items-center justify-between p-3 transition-colors duration-300",
        isWinner ? "bg-accent/10" : "",
        lit && "bg-white/[.06] shadow-[inset_2px_0_0_0_hsl(var(--vermilion))]"
      )}>
      <div className="flex items-center gap-3 min-w-0">
        {team ? (
          <>
            <div className="relative w-6 h-6 rounded-full overflow-hidden border border-border/50 shrink-0">
              <Image src={getImageUrl(team.logoUrl).imageUrl} alt={team.name} fill className="object-cover" />
            </div>
            <span className={cn("text-xs font-black truncate uppercase tracking-tighter", isWinner ? "text-accent" : "text-foreground/60")}>{team.name}</span>
          </>
        ) : (
          <span className="text-[10px] font-bold opacity-40 uppercase text-muted-foreground">TBD</span>
        )}
      </div>
      <span className="font-mono font-black text-sm">{score ?? '-'}</span>
    </div>
  );
}

function MatchNode({ match, teams, hot, setHot }: Readonly<{ match?: Match, teams: Team[] } & Hot>) {
  if (!match) return (
    <div className="w-full h-24 border border-border/50 bg-secondary/20 rounded-2xl flex items-center justify-center">
      <span className="text-[10px] font-black uppercase tracking-widest italic text-muted-foreground/40">Fixture Pending</span>
    </div>
  );

  const home = teams.find(t => t.id === match.homeTeamId);
  const away = teams.find(t => t.id === match.awayTeamId);

  const isHomeWinner = match.status === 'FINISHED' && (match.homeScore ?? 0) > (match.awayScore ?? 0);
  const isAwayWinner = match.status === 'FINISHED' && (match.awayScore ?? 0) > (match.homeScore ?? 0);

  return (
    <div className="w-full glass-card border-border/50 rounded-2xl overflow-hidden shadow-2xl">
      <div className="bg-secondary/20 px-3 py-1.5 border-b border-border/50 flex justify-between items-center">
        <span className="text-[8px] font-black uppercase tracking-[0.2em] opacity-40">{match.time} • {match.venue}</span>
        {match.status === 'LIVE' && <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />}
      </div>
      <TeamRow team={home} score={match.homeScore} isWinner={isHomeWinner} hot={hot} setHot={setHot} />
      <div className="h-px bg-border/50 mx-3" />
      <TeamRow team={away} score={match.awayScore} isWinner={isAwayWinner} hot={hot} setHot={setHot} />
    </div>
  );
}

/* hairline connectors from each semi-final to the final, drawn once on first view;
   only when the columns sit side by side */
function BracketLines({ box, from, to, lit }: Readonly<{ box: RefObject<HTMLDivElement | null>, from: RefObject<HTMLDivElement | null>[], to: RefObject<HTMLDivElement | null>, lit: boolean[] }>) {
  const [paths, setPaths] = useState<string[]>([]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const draw = () => {
      const o = el.getBoundingClientRect(), f = to.current?.getBoundingClientRect();
      if (!f) return;
      setPaths(from.flatMap(r => {
        const s = r.current?.getBoundingClientRect();
        if (!s || s.right > f.left) return [];
        const sx = s.right - o.left, sy = s.top + s.height / 2 - o.top;
        const fx = f.left - o.left, fy = f.top + f.height / 2 - o.top, mx = (sx + fx) / 2;
        return [`M${sx} ${sy}H${mx}V${fy}H${fx}`];
      }));
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, [box, from, to]);

  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
      {paths.map((d, i) => (
        <motion.path key={i} d={d} fill="none" strokeWidth={1}
          className={cn('transition-colors duration-300', lit[i] ? 'stroke-vermilion' : 'stroke-border')}
          initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }}
          transition={{ duration: 1.1, delay: 0.3 + i * 0.15, ease: [0.16, 1, 0.3, 1] }} />
      ))}
    </svg>
  );
}

export default function BracketPage() {
  const { matches, teams, loading } = useData();
  const { currentSeason } = useSeason();
  const [hot, setHot] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const semi1 = useRef<HTMLDivElement>(null), semi2 = useRef<HTMLDivElement>(null), finalRef = useRef<HTMLDivElement>(null);
  const [semiRefs] = useState(() => [semi1, semi2]);

  if (loading || !currentSeason) {
    return <div className="container mx-auto p-12"><Skeleton className="h-[600px] w-full opacity-10" /></div>;
  }

  const getMatchByStage = (stage: string, index: number = 0) => {
    return matches.filter(m => m.stage === stage)[index];
  };

  const getThirdPlaceMatch = () => {
    return matches.find(m => m.stage === 'OTHERS' && m.isThirdPlacePlayoff === true);
  };

  return (
    <div className="container mx-auto px-[var(--pad)] py-24 max-w-6xl relative z-10 space-y-16">
      <div className="text-center">
        <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-3">The Championship <span className="text-gradient-purple">Road</span></h1>
        <p className="text-muted-foreground text-lg">Elimination Protocol Active</p>
        <div className="mt-6 k-eyebrow">
          {currentSeason ? `${currentSeason.name} • ${currentSeason.year}` : 'CONNECTING...'}
        </div>
      </div>

      <div ref={boxRef} className="grid grid-cols-1 md:grid-cols-3 gap-12 items-center relative">
        <BracketLines box={boxRef} from={semiRefs} to={finalRef}
          lit={[0, 1].map(i => { const m = getMatchByStage('SEMI_FINALS', i); return !!hot && (m?.homeTeamId === hot || m?.awayTeamId === hot); })} />
        {/* SEMI FINALS */}
        <div className="space-y-24">
          <div className="text-center mb-8"><span className="text-[10px] font-black uppercase tracking-[0.3em] bg-secondary/50 px-4 py-1 rounded-full border border-border/50">Semi-Final 1</span></div>
          <div ref={semi1}><MatchNode teams={teams} match={getMatchByStage('SEMI_FINALS', 0)} hot={hot} setHot={setHot} /></div>
          <div className="text-center mt-12"><span className="text-[10px] font-black uppercase tracking-[0.3em] bg-secondary/50 px-4 py-1 rounded-full border border-border/50">Semi-Final 2</span></div>
          <div ref={semi2}><MatchNode teams={teams} match={getMatchByStage('SEMI_FINALS', 1)} hot={hot} setHot={setHot} /></div>
        </div>

        {/* GRAND FINAL */}
        <div className="flex flex-col items-center gap-12">
          {/* trophy: a breathing vermilion ring inside a slowly turning dotted orbit */}
          <div className="relative grid h-44 w-44 place-items-center">
            <div className="absolute inset-0 rounded-full bg-accent/15 blur-[80px]" />
            <svg viewBox="0 0 100 100" className="absolute inset-0 animate-[spin_28s_linear_infinite]" aria-hidden>
              <circle cx="50" cy="50" r="49" fill="none" className="stroke-vermilion/[.55]" strokeWidth=".5" strokeDasharray=".6 2.4" />
            </svg>
            <span className="absolute inset-5 animate-ping rounded-full border border-primary/40 [animation-duration:2.8s]" />
            <span className="absolute inset-5 rounded-full border border-primary/70 bg-background shadow-[0_0_40px_hsl(var(--vermilion)/.35)]" />
            <Trophy className="relative h-14 w-14 text-accent" strokeWidth={1.25} />
          </div>
          <div className="w-full max-w-sm">
            <div className="text-center mb-6"><span className="text-lg font-black italic uppercase tracking-tighter text-accent">Grand Finale</span></div>
            <div ref={finalRef}><MatchNode teams={teams} match={getMatchByStage('FINALS')} hot={hot} setHot={setHot} /></div>
          </div>
        </div>

        {/* OTHERS / BRONZE */}
        <div className="flex flex-col items-center">
          <div className="text-center mb-8"><span className="text-[10px] font-black uppercase tracking-[0.3em] bg-secondary/50 px-4 py-1 rounded-full border border-border/50">Eliminator Playoff</span></div>
          <MatchNode teams={teams} match={getThirdPlaceMatch()} hot={hot} setHot={setHot} />
        </div>
      </div>
    </div>
  );
}
