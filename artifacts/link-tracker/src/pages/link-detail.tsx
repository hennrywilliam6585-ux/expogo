import { useRoute, Link } from "wouter";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetLink, 
  useGetLinkVisits, 
  useGetLinkStats,
  getGetLinkQueryKey,
  getGetLinkVisitsQueryKey,
  getGetLinkStatsQueryKey,
  useListLocationSessions,
  useCreateLocationSession,
  getListLocationSessionsQueryKey,
} from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { WorldMap } from "@/components/world-map";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Button, buttonVariants } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow, format } from "date-fns";
import { ArrowLeft, Copy, Globe, Activity, MapPin, ExternalLink, LocateFixed, Smartphone } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

export default function LinkDetail() {
  const [, params] = useRoute("/links/:id");
  const id = params?.id ? parseInt(params.id, 10) : null;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: link, isLoading: linkLoading } = useGetLink(id!, { 
    query: { enabled: !!id, queryKey: id ? getGetLinkQueryKey(id) : ["link"] } 
  });
  const { data: visits, isLoading: visitsLoading } = useGetLinkVisits(id!, { 
    query: { enabled: !!id, queryKey: id ? getGetLinkVisitsQueryKey(id) : ["link-visits"] } 
  });
  const { data: stats, isLoading: statsLoading } = useGetLinkStats(id!, { 
    query: { enabled: !!id, queryKey: id ? getGetLinkStatsQueryKey(id) : ["link-stats"] } 
  });
  const { data: preciseSessions, isLoading: sessionsLoading } = useListLocationSessions({
    query: {
      enabled: !!id,
      queryKey: getListLocationSessionsQueryKey(),
      refetchInterval: 15000,
      select: sessions => sessions.filter(session => session.linkId === id),
    },
  });
  const createLocationSession = useCreateLocationSession();
  const [inviteToken, setInviteToken] = useState<string | null>(null);

  const handleCopy = () => {
    if (!link) return;
    const url = `${window.location.origin}/api/track/${link.slug}`;
    navigator.clipboard.writeText(url);
    toast({
      title: "URL Copied",
      description: "Tracking endpoint copied to clipboard.",
    });
  };

  const handleCreateInvite = () => {
    if (!id) return;
    createLocationSession.mutate(
      { data: { linkId: id } },
      {
        onSuccess: session => {
          setInviteToken(session.token);
          queryClient.invalidateQueries({ queryKey: getListLocationSessionsQueryKey() });
          toast({
            title: "Precise-location invite created",
            description: "Share the 6-digit code with the user, who must install the companion app and grant background location permission.",
          });
        },
        onError: () => {
          toast({
            title: "Invite creation failed",
            description: "Could not create a precise-location invite.",
            variant: "destructive",
          });
        },
      },
    );
  };

  const handleCopyInvite = () => {
    if (!inviteToken) return;
    navigator.clipboard.writeText(`link-tracker-mobile://?token=${inviteToken}`);
    toast({
      title: "Mobile invite copied",
      description: "Send this invite to the user. Installation and location permission are still required.",
    });
  };

  const chartData = stats?.countryCounts.map(c => ({
    name: c.country || 'Unknown',
    count: c.count,
    code: c.countryCode
  })) || [];

  if (linkLoading) {
    return (
      <Layout>
        <div className="p-8 max-w-7xl mx-auto space-y-6">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-[400px] w-full" />
        </div>
      </Layout>
    );
  }

  if (!link) {
    return (
      <Layout>
        <div className="p-8 max-w-7xl mx-auto text-center py-20">
          <h2 className="text-xl font-mono text-muted-foreground">Endpoint Not Found</h2>
          <Link 
            href="/links" 
            className={buttonVariants({ variant: "outline", className: "mt-4 font-mono" })}
          >
            Return to Tracker List
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        
        <div className="flex items-center gap-4 mb-2">
          <Link 
            href="/links" 
            className={buttonVariants({ variant: "ghost", size: "icon", className: "hover:bg-muted" })}
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1">
            <h1 className="text-3xl font-sans font-bold tracking-tight text-primary uppercase">
              {link.name}
            </h1>
            <div className="flex items-center gap-3 mt-1 font-mono text-sm text-muted-foreground">
              <span className="text-foreground">/{link.slug}</span>
              <span>→</span>
              <a 
                href={link.redirectUrl} 
                target="_blank" 
                rel="noreferrer"
                className="flex items-center gap-1 hover:text-primary transition-colors border-b border-transparent hover:border-primary pb-0.5"
              >
                {link.redirectUrl} <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
          <Button onClick={handleCopy} className="font-mono gap-2 shadow-[0_0_15px_rgba(0,229,255,0.15)]">
            <Copy className="w-4 h-4" />
            COPY URL
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          <Card className="lg:col-span-2 border-border/50 bg-card overflow-hidden flex flex-col">
            <CardHeader className="bg-muted/20 border-b border-border pb-4">
              <CardTitle className="flex items-center gap-2 text-sm uppercase tracking-widest font-mono">
                <MapPin className="w-4 h-4 text-primary" />
                Target Geography
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 flex-1 min-h-[400px]">
              {visitsLoading ? (
                <Skeleton className="w-full h-full rounded-none" />
              ) : (
                <WorldMap visits={visits || []} preciseSessions={preciseSessions || []} />
              )}
            </CardContent>
          </Card>

          <Card className="border-border/50 bg-card flex flex-col">
            <CardHeader className="bg-muted/20 border-b border-border pb-4">
              <CardTitle className="flex items-center gap-2 text-sm uppercase tracking-widest font-mono">
                <Activity className="w-4 h-4 text-chart-2" />
                Regional Distribution
              </CardTitle>
              <CardDescription className="font-mono text-xs">Total Hits: {stats?.totalVisits || 0}</CardDescription>
            </CardHeader>
            <CardContent className="pt-6 flex-1">
              {statsLoading ? (
                <Skeleton className="w-full h-[300px]" />
              ) : chartData.length > 0 ? (
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                      <XAxis type="number" hide />
                      <YAxis 
                        dataKey="name" 
                        type="category" 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12, fontFamily: 'Space Mono' }}
                        width={100}
                      />
                      <Tooltip 
                        cursor={{ fill: 'hsl(var(--muted)/0.5)' }}
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--popover))', 
                          borderColor: 'hsl(var(--border))',
                          borderRadius: '0.25rem',
                          fontFamily: 'Space Mono',
                          fontSize: '12px'
                        }}
                        itemStyle={{ color: 'hsl(var(--primary))' }}
                      />
                      <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={index === 0 ? 'hsl(var(--primary))' : 'hsl(var(--chart-2))'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground font-mono text-sm opacity-50">
                  NO TELEMETRY DATA
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="border-primary/30 bg-card">
          <CardHeader className="bg-primary/5 border-b border-primary/20 pb-4">
            <CardTitle className="flex items-center gap-2 text-sm uppercase tracking-widest font-mono">
              <LocateFixed className="w-4 h-4 text-primary" />
              Precise GPS Sharing
            </CardTitle>
            <CardDescription className="font-mono text-xs">
              Create an invite for a user who has installed the mobile companion and agrees to share background location.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <Button
                onClick={handleCreateInvite}
                disabled={createLocationSession.isPending}
                className="font-mono gap-2"
              >
                <Smartphone className="w-4 h-4" />
                {createLocationSession.isPending ? "CREATING INVITE..." : "CREATE MOBILE INVITE"}
              </Button>
              {inviteToken && (
                <Button onClick={handleCopyInvite} variant="outline" className="font-mono gap-2">
                  <Copy className="w-4 h-4" />
                  COPY APP INVITE
                </Button>
              )}
            </div>
            {inviteToken && (
              <div className="rounded border border-primary/30 bg-muted/20 p-3 font-mono text-xs break-all">
                link-tracker-mobile://?token={inviteToken}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sessionsLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : preciseSessions?.length ? (
                preciseSessions.map(session => (
                  <div key={session.id} className="rounded border border-border/60 bg-muted/10 p-3 flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${session.status === "active" ? "bg-chart-5 animate-pulse" : "bg-muted-foreground"}`} />
                    <div className="min-w-0">
                      <div className="font-mono text-xs uppercase">
                        {session.status === "active" ? "LIVE PRECISE GPS" : session.status}
                      </div>
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {session.latestLat != null && session.latestLng != null
                          ? `${session.latestLat.toFixed(5)}, ${session.latestLng.toFixed(5)} · ±${session.accuracy ? Math.round(session.accuracy) : "?"}m`
                          : "Awaiting the user’s first GPS update"}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-xs text-muted-foreground font-mono">
                  No precise-location session has been created for this endpoint.
                </div>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground font-mono">
              The existing tracking link still records IP estimates. It cannot install an app or obtain GPS by itself.
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card">
          <CardHeader className="bg-muted/20 border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-sm uppercase tracking-widest font-mono">
              <Globe className="w-4 h-4 text-chart-3" />
              Raw Intercept Log
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {visitsLoading ? (
              <div className="p-6 space-y-4">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/10 border-border/50">
                    <TableHead>Timestamp</TableHead>
                    <TableHead>IP Address</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>User Agent Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visits?.map((visit) => (
                    <TableRow key={visit.id} className="border-border/50 hover:bg-muted/20 transition-colors">
                      <TableCell className="text-muted-foreground whitespace-nowrap font-mono text-xs">
                        {format(new Date(visit.visitedAt), 'MMM dd, HH:mm:ss')}
                        <div className="opacity-50 text-[10px] mt-1">
                          {formatDistanceToNow(new Date(visit.visitedAt), { addSuffix: true })}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-primary font-bold">
                        {visit.ip}
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          {visit.countryCode && (
                            <img 
                              src={`https://flagcdn.com/16x12/${visit.countryCode.toLowerCase()}.png`} 
                              alt={visit.countryCode}
                              className="opacity-80"
                            />
                          )}
                          <span className="text-sm">
                            {visit.city ? `${visit.city}, ` : ''}{visit.country || 'Unknown'}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground max-w-[300px] truncate" title={visit.userAgent || 'Unknown'}>
                        {visit.userAgent || 'Unknown'}
                      </TableCell>
                    </TableRow>
                  ))}
                  {visits?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-8 text-muted-foreground font-mono">
                        Awaiting first intercept...
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

      </div>
    </Layout>
  );
}
