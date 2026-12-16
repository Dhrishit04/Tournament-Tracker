'use client';
import Image from 'next/image';
import { useMemo, useState } from 'react';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Pencil } from 'lucide-react';
import { motion } from 'framer-motion';
import { FadeUp, CinematicFade, CountUp } from '@/components/ui/animations';

import type { Match, Standing, Team, TeamStats } from '@/types';
import { useData } from '@/hooks/use-data';
import { useAuth } from '@/hooks/use-auth';
import { Skeleton } from '@/components/ui/skeleton';
import { getImageUrl, cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useSeason } from '@/contexts/season-context';

const standingEditSchema = z.object({
    matchesPlayed: z.coerce.number().min(0),
    matchesWon: z.coerce.number().min(0),
    matchesDrawn: z.coerce.number().min(0),
    matchesLost: z.coerce.number().min(0),
    totalGoals: z.coerce.number().min(0),
    goalsAgainst: z.coerce.number().min(0),
});


function TeamCell({ team }: Readonly<{ team: Standing['team'] }>) {
    const logo = getImageUrl(team.logoUrl);
    return (
        <div className="flex items-center gap-3">
            <div className="relative w-8 h-8 rounded-full overflow-hidden border border-white/5 shadow-sm">
                <Image
                    src={logo.imageUrl}
                    alt={`${team.name} logo`}
                    fill
                    className="object-cover"
                    data-ai-hint={logo.imageHint}
                />
            </div>
            <span className="font-bold tracking-tight uppercase text-xs">{team.name}</span>
        </div>
    );
}

function StandingsEditForm({
    team,
    onSubmit,
    onClose,
}: Readonly<{
    team: Team;
    onSubmit: (data: z.infer<typeof standingEditSchema>) => void;
    onClose: () => void;
}>) {
    const form = useForm<z.infer<typeof standingEditSchema>>({
        resolver: zodResolver(standingEditSchema),
        defaultValues: {
            matchesPlayed: team.stats.matchesPlayed || 0,
            matchesWon: team.stats.matchesWon || 0,
            matchesDrawn: team.stats.matchesDrawn || 0,
            matchesLost: team.stats.matchesLost || 0,
            totalGoals: team.stats.totalGoals || 0,
            goalsAgainst: team.stats.goalsAgainst || 0,
        },
    });

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 grid grid-cols-2 gap-4">
                <FormField control={form.control} name="matchesPlayed" render={({ field }) => (
                    <FormItem><FormLabel>Played</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="matchesWon" render={({ field }) => (
                    <FormItem><FormLabel>Won</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="matchesDrawn" render={({ field }) => (
                    <FormItem><FormLabel>Drawn</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="matchesLost" render={({ field }) => (
                    <FormItem><FormLabel>Lost</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="totalGoals" render={({ field }) => (
                    <FormItem><FormLabel>Goals For</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="goalsAgainst" render={({ field }) => (
                    <FormItem><FormLabel>Goals Against</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <DialogFooter className="col-span-2">
                    <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" className="hover-lift glow-purple bg-accent hover:bg-accent/90 text-accent-foreground">Save Changes</Button>
                </DialogFooter>
            </form>
        </Form>
    );
}

const pts = (s: TeamStats) => (s.matchesWon || 0) * 3 + (s.matchesDrawn || 0);
const gd = (s: TeamStats) => (s.totalGoals || 0) - (s.goalsAgainst || 0);
const byTable = (a: Team, b: Team) =>
    pts(b.stats) - pts(a.stats) || gd(b.stats) - gd(a.stats) ||
    (b.stats.totalGoals || 0) - (a.stats.totalGoals || 0) || a.name.localeCompare(b.name);

/* Places gained (+) or lost (-) since the previous matchday: the table is rebuilt
   with the latest day's results taken back out. Empty until two matchdays exist. */
function tableMoves(teams: Team[], matches: Match[], groupOf: (t: Team) => string) {
    const moves = new Map<string, number>();
    const done = matches.filter(m => m.status === 'FINISHED');
    const day = (m: Match) => new Date(m.date).toDateString();
    const days = [...new Set(done.map(day))].sort((a, b) => +new Date(a) - +new Date(b));
    if (days.length < 2) return moves;
    const last = done.filter(m => day(m) === days[days.length - 1]);

    const before = new Map(teams.map(t => [t.id, { ...t, stats: { ...t.stats } }]));
    for (const m of last) {
        for (const [id, f, a] of [[m.homeTeamId, m.homeScore ?? 0, m.awayScore ?? 0], [m.awayTeamId, m.awayScore ?? 0, m.homeScore ?? 0]] as const) {
            const s = before.get(id)?.stats;
            if (!s) continue;
            s.matchesPlayed = (s.matchesPlayed || 0) - 1;
            s.totalGoals = (s.totalGoals || 0) - f;
            s.goalsAgainst = (s.goalsAgainst || 0) - a;
            if (f > a) s.matchesWon = (s.matchesWon || 0) - 1;
            else if (f < a) s.matchesLost = (s.matchesLost || 0) - 1;
            else s.matchesDrawn = (s.matchesDrawn || 0) - 1;
        }
    }
    const rank = (list: Team[]) => {
        const r = new Map<string, number>(), seen = new Map<string, number>();
        [...list].sort(byTable).forEach(t => {
            const g = groupOf(t), n = (seen.get(g) || 0) + 1;
            seen.set(g, n); r.set(t.id, n);
        });
        return r;
    };
    const now = rank(teams), then = rank([...before.values()]);
    teams.forEach(t => moves.set(t.id, (then.get(t.id) || 0) - (now.get(t.id) || 0)));
    return moves;
}

function MoveMark({ by }: Readonly<{ by?: number }>) {
    if (!by) return null;
    const up = by > 0;
    return (
        <span
            className={cn('k-move block text-[8px] font-black leading-none sm:ml-1 sm:inline-block sm:align-middle sm:text-[9px]', up ? 'text-green-500' : 'text-red-500')}
            style={{ '--k-from': up ? '4px' : '-4px' } as React.CSSProperties}
            title={`${up ? 'Up' : 'Down'} ${Math.abs(by)} since the last matchday`}
        >
            {up ? '▲' : '▼'}{Math.abs(by)}
        </span>
    );
}

function goalDifferenceClass(gd: number) {
    if (gd > 0) return "text-blue-400";
    if (gd < 0) return "text-destructive";
    return "";
}

function StandingsTable({ standings, isAdmin, onEditClick, moves, zone = 0 }: Readonly<{ standings: Standing[], isAdmin: boolean, onEditClick: (id: string) => void, moves: Map<string, number>, zone?: number }>) {
    return (
        <div className="overflow-x-auto custom-scrollbar">
            <Table className="[&_td]:px-2 [&_th]:px-2 sm:[&_td]:px-4 sm:[&_th]:px-4">
                <TableHeader className="bg-white/5">
                    <TableRow className="border-white/10">
                        <TableHead className="w-[50px] text-center text-[10px] font-black uppercase tracking-widest"><span className="sm:hidden">#</span><span className="hidden sm:inline">Rank</span></TableHead>
                        <TableHead className="text-[10px] font-black uppercase tracking-widest">Club</TableHead>
                        <TableHead className="text-center text-[10px] font-black uppercase tracking-widest">MP</TableHead>
                        <TableHead className="text-center text-[10px] font-black uppercase tracking-widest">W</TableHead>
                        <TableHead className="text-center text-[10px] font-black uppercase tracking-widest">D</TableHead>
                        <TableHead className="text-center text-[10px] font-black uppercase tracking-widest">L</TableHead>
                        <TableHead className="hidden sm:table-cell text-center text-[10px] font-black uppercase tracking-widest">GF</TableHead>
                        <TableHead className="hidden sm:table-cell text-center text-[10px] font-black uppercase tracking-widest">GA</TableHead>
                        <TableHead className="text-center text-[10px] font-black uppercase tracking-widest">GD</TableHead>
                        <TableHead className="font-black text-center text-[10px] uppercase tracking-widest text-accent">Pts</TableHead>
                        {isAdmin && <TableHead className="text-right text-[10px] font-black uppercase tracking-widest">Edit</TableHead>}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {standings.map((standing, idx) => (
                        <TableRow key={standing.team.id} className="border-white/5 transition-all duration-300 hover:bg-accent/5 hover:shadow-[inset_2px_0_0_0_hsl(var(--accent))] relative group">
                            <TableCell className="relative font-black text-center text-sm sm:whitespace-nowrap">
                                {standing.rank <= zone && (
                                    // semi-final places: a hairline that rises up the row edge once
                                    <motion.span aria-hidden title="Semi-final place"
                                        initial={{ scaleY: 0, opacity: 0 }} whileInView={{ scaleY: 1, opacity: 1 }} viewport={{ once: true }}
                                        transition={{ duration: 0.7, delay: 0.5 + idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                                        className="absolute left-0 inset-y-2 w-0.5 rounded-full bg-vermilion/70" />
                                )}
                                <span className="opacity-40">{standing.rank}</span><MoveMark by={moves.get(standing.team.id)} /></TableCell>
                            <TableCell>
                                <TeamCell team={standing.team} />
                            </TableCell>
                            <TableCell className="text-center font-mono text-sm">{standing.played}</TableCell>
                            <TableCell className="text-center font-mono text-sm text-green-500/80">{standing.won}</TableCell>
                            <TableCell className="text-center font-mono text-sm">{standing.drawn}</TableCell>
                            <TableCell className="text-center font-mono text-sm text-red-500/80">{standing.lost}</TableCell>
                            <TableCell className="hidden sm:table-cell text-center font-mono text-sm">{standing.goalsFor}</TableCell>
                            <TableCell className="hidden sm:table-cell text-center font-mono text-sm">{standing.goalsAgainst}</TableCell>
                            <TableCell className={cn(
                                "text-center font-mono text-sm font-bold",
                                goalDifferenceClass(standing.goalDifference)
                            )}>
                                {standing.goalDifference > 0 ? `+${standing.goalDifference}` : standing.goalDifference}
                            </TableCell>
                            <TableCell className="font-black text-center text-base text-accent"><CountUp value={standing.points} /></TableCell>
                            {isAdmin && (
                                <TableCell className="text-right">
                                    <Button variant="ghost" size="icon" onClick={() => onEditClick(standing.team.id)} className="hover:bg-accent/10 hover:text-accent h-8 w-8">
                                        <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                </TableCell>
                            )}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    )
}

function LoadingSkeleton() {
    return (
        <div className="overflow-x-auto custom-scrollbar">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-[50px]">Rank</TableHead>
                        <TableHead>Team</TableHead>
                        <TableHead className="text-center">MP</TableHead>
                        <TableHead className="text-center">W</TableHead>
                        <TableHead className="text-center">D</TableHead>
                        <TableHead className="text-center">L</TableHead>
                        <TableHead className="text-center">GF</TableHead>
                        <TableHead className="text-center">GA</TableHead>
                        <TableHead className="text-center">GD</TableHead>
                        <TableHead className="text-center">Pts</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {Array.from({ length: 4 }, (_, i) => i).map((i) => (
                        <TableRow key={i}>
                            <TableCell><Skeleton className="h-5 w-5 mx-auto" /></TableCell>
                            <TableCell><div className='flex items-center gap-3'><Skeleton className="w-8 h-8 rounded-full" /><Skeleton className="h-5 w-32" /></div></TableCell>
                            <TableCell><Skeleton className="h-5 w-5 mx-auto" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-5 mx-auto" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-5 mx-auto" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-5 mx-auto" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-5 mx-auto" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-5 mx-auto" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-5 mx-auto" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-5 mx-auto" /></TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    )
}

export default function StandingsPage() {
    const { teams, players, matches, loading, updateTeam } = useData();
    const { currentSeason, loading: seasonLoading } = useSeason();
    const { isAdmin } = useAuth();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
    const { toast } = useToast();

    const isGroupMode = currentSeason?.matchConfig?.isGroupModeActive || false;

    const standingsData = useMemo(() => {
        if (!teams || teams.length === 0) return { groups: {} as Record<string, Standing[]>, standalone: [] };

        const calculateStanding = (team: Team) => {
            const { stats } = team;
            const points = (stats.matchesWon || 0) * 3 + (stats.matchesDrawn || 0);
            const goalDifference = (stats.totalGoals || 0) - (stats.goalsAgainst || 0);
            return {
                rank: 0,
                team: { id: team.id, name: team.name, logoUrl: team.logoUrl, group: team.group },
                played: stats.matchesPlayed || 0,
                won: stats.matchesWon || 0,
                drawn: stats.matchesDrawn || 0,
                lost: stats.matchesLost || 0,
                goalsFor: stats.totalGoals || 0,
                goalsAgainst: stats.goalsAgainst || 0,
                goalDifference: goalDifference,
                points: points,
            } as Standing;
        };

        // Standard sorting: Points -> GD -> GF -> Alphabetical
        const sortStanding = (a: Standing, b: Standing) => {
            return (
                b.points - a.points ||
                b.goalDifference - a.goalDifference ||
                b.goalsFor - a.goalsFor ||
                a.team.name.localeCompare(b.team.name)
            );
        };

        if (isGroupMode) {
            const groups: Record<string, Standing[]> = {};
            teams.forEach(team => {
                const groupKey = (team.group && team.group !== 'None') ? team.group : 'Unassigned';
                if (!groups[groupKey]) groups[groupKey] = [];
                groups[groupKey].push(calculateStanding(team));
            });

            Object.keys(groups).forEach(key => {
                groups[key].sort(sortStanding);
                groups[key].forEach((standing, index) => {
                    standing.rank = index + 1;
                });
            });
            return { groups, standalone: [] };
        } else {
            const standalone = teams.map(calculateStanding).sort(sortStanding);
            standalone.forEach((s, i) => s.rank = i + 1);
            return { groups: {} as Record<string, Standing[]>, standalone };
        }
    }, [teams, isGroupMode]);

    const moves = useMemo(
        () => tableMoves(teams, matches, t => isGroupMode && t.group && t.group !== 'None' ? t.group : 'Unassigned'),
        [teams, matches, isGroupMode]);

    const handleEditClick = (teamId: string) => {
        const teamToEdit = teams.find(t => t.id === teamId);
        if (teamToEdit) {
            setSelectedTeam(teamToEdit);
            setIsDialogOpen(true);
        }
    }

    const handleFormSubmit = (data: z.infer<typeof standingEditSchema>) => {
        if (!selectedTeam) return;

        const teamPlayers = players.filter(p => p.teamId === selectedTeam.id);
        const totalPlayerGoals = teamPlayers.reduce((acc, p) => acc + (p.goals || 0), 0);

        if (data.totalGoals < totalPlayerGoals) {
            toast({
                variant: 'destructive',
                title: 'Invalid Goal Count',
                description: `Total goals cannot be less than the sum of player goals (${totalPlayerGoals}).`,
            });
            return;
        }

        const currentTeamStats = teams.find(t => t.id === selectedTeam.id)?.stats;
        if (!currentTeamStats) return;

        const updatedTeamStats: TeamStats = {
            ...currentTeamStats,
            ...data,
        };

        const updatedTeam: Team = {
            ...selectedTeam,
            stats: updatedTeamStats
        };

        void updateTeam(updatedTeam);
        setIsDialogOpen(false);
        setSelectedTeam(null);
    }

    const pageLoading = loading || seasonLoading;
    const groupKeys = Object.keys(standingsData.groups).sort((a, b) => a.localeCompare(b));

    const renderStandings = () => {
        if (pageLoading) return <Card className="glass-card border-white/5"><CardContent className="pt-6"><LoadingSkeleton /></CardContent></Card>;
        if (!isGroupMode) return (
            <CinematicFade delay={0.2}>
                <Card className="glass-card border-white/5 overflow-hidden shadow-2xl">
                    <CardHeader className="bg-white/5 border-b border-white/5 py-4">
                        <CardTitle className="text-xl font-black italic uppercase tracking-tighter flex items-center gap-3">
                                                                    Global Leaderboard
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        {standingsData.standalone.length > 0 ? (
                            <StandingsTable
                                standings={standingsData.standalone}
                                isAdmin={isAdmin}
                                onEditClick={handleEditClick}
                                moves={moves}
                                zone={4}
                            />
                        ) : (
                            <p className="text-muted-foreground text-center py-20 font-bold uppercase tracking-widest text-xs opacity-30">No teams found for this season.</p>
                        )}
                    </CardContent>
                </Card>
            </CinematicFade>
        );
        if (groupKeys.length === 0) return <Card className="glass-card border-white/5"><CardContent><p className="text-muted-foreground text-center py-20 font-bold uppercase tracking-widest text-xs opacity-30">No groups configured.</p></CardContent></Card>;
        return groupKeys.map((key, idx) => (
            <CinematicFade
                key={key}
                delay={0.2 + (idx * 0.1)}
            >
                <Card className="glass-card border-white/5 overflow-hidden shadow-2xl">
                    <CardHeader className="bg-white/5 border-b border-white/5 py-4">
                        <CardTitle className="text-xl font-black italic uppercase tracking-tighter flex items-center gap-3">
                                                                        Group {key}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <StandingsTable
                            standings={standingsData.groups[key]}
                            isAdmin={isAdmin}
                            onEditClick={handleEditClick}
                                moves={moves}
                        />
                    </CardContent>
                </Card>
            </CinematicFade>
        ));
    };

    return (
        <div className="container mx-auto px-[var(--pad)] py-24 max-w-6xl relative z-10">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-12 text-center md:text-left"
            >
                <FadeUp delay={0.1}>
                    <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-3 flex flex-wrap gap-[0.2em] justify-center md:justify-start">
                        League <span className="text-gradient-purple">Standings</span>
                    </h1>
                </FadeUp>
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="text-muted-foreground text-lg">Real-time tournament positioning and competitive analytics.</motion.p>
                <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.7 }} className="mt-6 k-eyebrow">
                    {currentSeason ? `${currentSeason.name} • ${currentSeason.year}` : 'CONNECTING...'}
                </motion.div>
            </motion.div>

            <div className="space-y-12">
                {renderStandings()}
            </div>

            {selectedTeam && (
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                    <DialogContent className="bg-card/40 backdrop-blur-2xl border border-white/5 shadow-2xl sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Override <span className="text-accent">Stats</span></DialogTitle>
                            <DialogDescription className="text-white/60">Manually adjust performance metrics for {selectedTeam.name}.</DialogDescription>
                        </DialogHeader>
                        <StandingsEditForm
                            team={selectedTeam}
                            onSubmit={handleFormSubmit}
                            onClose={() => setIsDialogOpen(false)}
                        />
                    </DialogContent>
                </Dialog>
            )}
        </div>
    );
}
