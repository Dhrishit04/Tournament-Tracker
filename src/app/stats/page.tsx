'use client';

import { useData } from '@/hooks/use-data';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Trophy, Medal, Goal, Footprints } from 'lucide-react';
import Image from 'next/image';
import { getImageUrl, cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { useSeason } from '@/contexts/season-context';
import { FadeUp, CinematicFade, ScrollReveal } from '@/components/ui/animations';
import { motion } from 'framer-motion';

// bars and the leader's underline draw once, when the table comes into view
const DRAW = { initial: { scaleX: 0 }, whileInView: { scaleX: 1 }, viewport: { once: true } } as const;

function RankBadge({ idx }: Readonly<{ idx: number }>) {
  if (idx === 0) return <Trophy className="h-5 w-5 text-yellow-500 mx-auto" />;
  if (idx === 1) return <Medal className="h-5 w-5 text-slate-300 mx-auto" />;
  if (idx === 2) return <Medal className="h-5 w-5 text-orange-400 mx-auto" />;
  return <span className="font-mono font-black text-xs opacity-30">{idx + 1}</span>;
}

function Leaderboard({ data, type, getTeamName }: Readonly<{ data: any[], type: 'goals' | 'assists', getTeamName: (tid: string) => string }>) {
  return (
  <Table className="[&_td]:px-2 [&_th]:px-2 sm:[&_td]:px-4 sm:[&_th]:px-4">
    <TableHeader>
      <TableRow className="border-white/5 hover:bg-transparent">
        <TableHead className="w-16 h-14 text-[10px] font-black uppercase tracking-widest text-muted-foreground text-center"><span className="sm:hidden">#</span><span className="hidden sm:inline">Rank</span></TableHead>
        <TableHead className="h-14 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Athlete</TableHead>
        <TableHead className="h-14 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Club</TableHead>
        <TableHead className="h-14 text-[10px] font-black uppercase tracking-widest text-muted-foreground text-center">{type === 'goals' ? <><span className="sm:hidden">G</span><span className="hidden sm:inline">Goals</span></> : <><span className="sm:hidden">A</span><span className="hidden sm:inline">Assists</span></>}</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {data.map((player, idx) => {
        const avatar = getImageUrl(player.avatarUrl);
        const isTop3 = idx < 3;
        const value: number = player[type] || 0;
        const best: number = data[0]?.[type] || 0;
        return (
          <TableRow key={player.id} className="border-white/5 transition-all duration-300 hover:bg-accent/5 hover:shadow-[inset_2px_0_0_0_hsl(var(--accent))] relative group">
            <TableCell className="text-center">
              <RankBadge idx={idx} />
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-3">
                <div className="relative w-10 h-10 rounded-xl overflow-hidden border border-white/10">
                  <Image src={avatar.imageUrl} alt={player.name} fill className="object-cover" />
                </div>
                <div>
                  <p className="relative inline-block font-bold text-sm uppercase tracking-tight">
                    {player.name}
                    {idx === 0 && value > 0 && (
                      <motion.span {...DRAW} transition={{ duration: 0.9, delay: 0.6, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute inset-x-0 -bottom-0.5 h-px origin-left bg-yellow-500" />
                    )}
                  </p>
                  <p className="text-[8px] font-black uppercase tracking-[0.2em] text-muted-foreground">Elite Athlete</p>
                </div>
              </div>
            </TableCell>
            <TableCell>
              <span className="text-xs font-bold opacity-60">{getTeamName(player.teamId)}</span>
            </TableCell>
            <TableCell className="text-center">
              <span className={cn(
                "font-mono font-black text-lg",
                isTop3 ? "text-accent" : "text-white/80"
              )}>
                {value}
              </span>
              <span className="mx-auto mt-1 block h-0.5 w-10 overflow-hidden rounded-full bg-white/5">
                <motion.span {...DRAW} transition={{ duration: 0.9, delay: 0.2 + idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                  className={cn("block h-full origin-left", isTop3 ? "bg-accent" : "bg-white/40")}
                  style={{ width: `${best ? (value / best) * 100 : 0}%` }} />
              </span>
            </TableCell>
          </TableRow>
        );
      })}
    </TableBody>
  </Table>
);
}

export default function StatisticsPage() {
  const { players, teams, loading } = useData();
  const { currentSeason } = useSeason();

  const topScorers = [...players].sort((a, b) => (b.goals || 0) - (a.goals || 0)).slice(0, 10);
  const topPlaymakers = [...players].sort((a, b) => (b.assists || 0) - (a.assists || 0)).slice(0, 10);

  const getTeamName = (tid: string) => teams.find(t => t.id === tid)?.name || 'Unassigned';

  if (loading) {
    return (
      <div className="container mx-auto px-[var(--pad)] py-12 space-y-10">
        <Skeleton className="h-12 w-64 opacity-20" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Skeleton className="h-[600px] w-full opacity-10" />
          <Skeleton className="h-[600px] w-full opacity-10" />
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-[var(--pad)] py-24 max-w-6xl relative z-10 space-y-12">
      <ScrollReveal className="text-center md:text-left">
        <div>
        <FadeUp delay={0.1}>
          <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-3 flex flex-wrap gap-[0.2em] justify-center md:justify-start">
            Elite <span className="text-gradient-purple">Stats</span>
          </h1>
        </FadeUp>
        <p className="text-muted-foreground text-lg">Season Leaderboards and Individual Brilliance.</p>
        <div className="mt-6 k-eyebrow">
          {currentSeason ? `${currentSeason.name} • ${currentSeason.year}` : 'CONNECTING...'}
        </div>
      </div>
      </ScrollReveal>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        <CinematicFade delay={0.2}>
          <Card className="glass-card border-white/5 overflow-hidden h-full">
            <CardHeader className="bg-white/5 border-b border-white/5 flex flex-row items-center gap-4">
              <div className="p-3 bg-accent/10 rounded-2xl text-accent"><Goal className="h-6 w-6" /></div>
              <div>
                <CardTitle className="text-xl font-black italic uppercase tracking-tighter">Golden Boot</CardTitle>
                <CardDescription className="text-[10px] uppercase font-bold tracking-widest">Top goal scoring athletes</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Leaderboard data={topScorers} type="goals" getTeamName={getTeamName} />
            </CardContent>
          </Card>
        </CinematicFade>

        <CinematicFade delay={0.4}>
          <Card className="glass-card border-white/5 overflow-hidden h-full">
            <CardHeader className="bg-white/5 border-b border-white/5 flex flex-row items-center gap-4">
              <div className="p-3 bg-blue-500/10 rounded-2xl text-blue-400"><Footprints className="h-6 w-6" /></div>
              <div>
                <CardTitle className="text-xl font-black italic uppercase tracking-tighter">Playmaker Hub</CardTitle>
                <CardDescription className="text-[10px] uppercase font-bold tracking-widest">Top assist providers</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Leaderboard data={topPlaymakers} type="assists" getTeamName={getTeamName} />
            </CardContent>
          </Card>
        </CinematicFade>
      </div>
    </div>
  );
}
