import { useState } from "react";
import {
  useListLinks,
  useGetRecentVisits,
  useListLocationSessions,
  getListLocationSessionsQueryKey,
  useCreateLocationSession,
} from "@workspace/api-client-react";
import { WorldMap } from "@/components/world-map";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Link2, MousePointerClick, Globe, Activity, Clock, LocateFixed, Copy, Smartphone, ShieldCheck } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const { toast } = useToast();
  const { data: links, isLoading: linksLoading } = useListLinks();
  const { data: recentVisits, isLoading: visitsLoading } = useGetRecentVisits();
  const { data: preciseSessions, isLoading: sessionsLoading } = useListLocationSessions({
    query: { queryKey: getListLocationSessionsQueryKey(), refetchInterval: 15000 },
  });
  const createLocationSession = useCreateLocationSession();
  const [selectedLinkId, setSelectedLinkId] = useState("");
  const [inviteToken, setInviteToken] = useState<string | null>(null);

  const totalLinks = links?.length || 0;
  const totalVisits = links?.reduce((acc, link) => acc + link.visitCount, 0) || 0;
  
  const uniqueCountries = new Set(
    recentVisits?.map(v => v.countryCode || v.country).filter(Boolean)
  ).size;
  const activePreciseSessions =
    preciseSessions?.filter(session => session.status === "active").length || 0;

  const handleCreateInvite = () => {
    const linkId = Number(selectedLinkId);
    if (!Number.isInteger(linkId) || linkId <= 0) {
      toast({
        title: "Choose a tracker link first",
        description: "The mobile connection needs to be associated with a tracker link.",
        variant: "destructive",
      });
      return;
    }

    createLocationSession.mutate(
      { data: { linkId } },
      {
        onSuccess: session => {
          setInviteToken(session.token);
          toast({
            title: "6-digit mobile invite code generated",
            description: "Share the app invite with the consenting user.",
          });
        },
        onError: () => {
          toast({
            title: "Could not generate token",
            description: "Try again after confirming the API server is available.",
            variant: "destructive",
          });
        },
      },
    );
  };

  const handleCopyInvite = () => {
    if (!inviteToken) return;
    void navigator.clipboard.writeText(`link-tracker-mobile://?token=${inviteToken}`);
    toast({
      title: "App invite copied",
      description: "Send it to the user who will install the companion app.",
    });
  };

  return (
    <Layout>
      <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        
        <header>
          <h1 className="text-3xl font-sans font-bold tracking-tight text-foreground flex items-center gap-3">
            <Activity className="w-8 h-8 text-primary" />
            GLOBAL OVERVIEW
          </h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm max-w-2xl">
            Live telemetry of active tracking operations. Monitoring {totalLinks} configured endpoints.
          </p>
        </header>

        {/* Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          <Card className="border-t-4 border-t-primary shadow-[0_4px_20px_-4px_rgba(0,229,255,0.1)]">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-sm font-medium uppercase text-muted-foreground font-mono">Active Links</CardTitle>
              <Link2 className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              {linksLoading ? <Skeleton className="h-8 w-20" /> : (
                <div className="text-3xl font-bold font-mono">{totalLinks}</div>
              )}
            </CardContent>
          </Card>

          <Card className="border-t-4 border-t-chart-2 shadow-[0_4px_20px_-4px_rgba(51,153,255,0.1)]">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-sm font-medium uppercase text-muted-foreground font-mono">Total Intercepts</CardTitle>
              <MousePointerClick className="h-4 w-4 text-chart-2" />
            </CardHeader>
            <CardContent>
              {linksLoading ? <Skeleton className="h-8 w-20" /> : (
                <div className="text-3xl font-bold font-mono text-chart-2">{totalVisits}</div>
              )}
            </CardContent>
          </Card>

          <Card className="border-t-4 border-t-chart-3 shadow-[0_4px_20px_-4px_rgba(153,102,255,0.1)]">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-sm font-medium uppercase text-muted-foreground font-mono">Geographic Reach</CardTitle>
              <Globe className="h-4 w-4 text-chart-3" />
            </CardHeader>
            <CardContent>
              {visitsLoading ? <Skeleton className="h-8 w-20" /> : (
                <div className="text-3xl font-bold font-mono text-chart-3">{uniqueCountries} Regions</div>
              )}
            </CardContent>
          </Card>
          <Card className="border-t-4 border-t-chart-5 shadow-[0_4px_20px_-4px_rgba(0,229,255,0.1)]">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-sm font-medium uppercase text-muted-foreground font-mono">Precise GPS</CardTitle>
              <LocateFixed className="h-4 w-4 text-chart-5" />
            </CardHeader>
            <CardContent>
              {sessionsLoading ? <Skeleton className="h-8 w-20" /> : (
                <div className="text-3xl font-bold font-mono text-chart-5">{activePreciseSessions} Active</div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="border-primary/30 bg-card">
          <CardHeader className="bg-primary/5 border-b border-primary/20">
            <CardTitle className="flex items-center gap-2 text-sm uppercase tracking-widest font-mono">
              <Smartphone className="w-4 h-4 text-primary" />
              Connect a consenting device
            </CardTitle>
            <CardDescription className="font-mono text-xs max-w-3xl">
              Generate a one-time 6-digit invite code for the Link Tracker mobile companion.
              The user must install the app, paste or open this invite, and grant location permission.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center gap-3">
              <select
                value={selectedLinkId}
                onChange={event => setSelectedLinkId(event.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm font-mono text-foreground lg:max-w-sm"
                aria-label="Tracker link for mobile connection"
              >
                <option value="">Select a tracker link…</option>
                {links?.map(link => (
                  <option key={link.id} value={link.id}>
                    {link.name} — /{link.slug}
                  </option>
                ))}
              </select>
              <Button
                onClick={handleCreateInvite}
                disabled={createLocationSession.isPending || !links?.length}
                className="font-mono gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                {createLocationSession.isPending ? "GENERATING…" : "GENERATE CONNECTION TOKEN"}
              </Button>
              {inviteToken && (
                <Button onClick={handleCopyInvite} variant="outline" className="font-mono gap-2">
                  <Copy className="w-4 h-4" />
                  COPY INVITE
                </Button>
              )}
            </div>
            {inviteToken ? (
              <div className="rounded border border-primary/30 bg-muted/20 p-3 space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-widest text-primary">New app invite</div>
                <div className="font-mono text-xs break-all text-foreground">
                  link-tracker-mobile://?token={inviteToken}
                </div>
                <p className="text-[11px] text-muted-foreground font-mono">
                  This 6-digit code authorizes precise GPS updates for the selected link until the user stops sharing.
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-muted-foreground font-mono">
                No token is shown until you generate one. Existing tracker links still provide IP-based estimates only.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Map Section */}
        <Card className="overflow-hidden border-border/50">
          <CardHeader className="bg-muted/20 border-b border-border">
            <CardTitle className="flex items-center gap-2 text-sm uppercase tracking-widest font-mono">
              <Globe className="w-4 h-4 text-primary" />
              Location Map
            </CardTitle>
            <CardDescription className="font-mono text-xs">
              IP markers are estimates. Active precise GPS sessions are authorized device fixes.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {visitsLoading || sessionsLoading ? (
              <Skeleton className="w-full h-[500px] rounded-none" />
            ) : (
              <div className="h-[500px]">
                <WorldMap visits={recentVisits || []} preciseSessions={preciseSessions || []} />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity Table */}
        <Card className="border-border/50">
          <CardHeader className="bg-muted/20 border-b border-border">
            <CardTitle className="flex items-center gap-2 text-sm uppercase tracking-widest font-mono">
              <Clock className="w-4 h-4 text-primary" />
              Recent Activity Feed
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {visitsLoading ? (
              <div className="p-6 space-y-4">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/10 border-border/50">
                    <TableHead>Time</TableHead>
                    <TableHead>Target Link</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>IP Address</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentVisits?.slice(0, 15).map((visit) => (
                    <TableRow key={visit.id} className="border-border/50 hover:bg-muted/20 transition-colors">
                      <TableCell className="text-muted-foreground whitespace-nowrap">
                        {formatDistanceToNow(new Date(visit.visitedAt), { addSuffix: true })}
                      </TableCell>
                      <TableCell className="font-bold text-primary">
                        {visit.linkName}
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
                          {visit.city ? `${visit.city}, ` : ''}{visit.country || 'Unknown Location'}
                          <span className="ml-2 text-[10px] uppercase text-muted-foreground">IP estimate</span>
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-muted-foreground">
                        {visit.ip}
                      </TableCell>
                    </TableRow>
                  ))}
                  {recentVisits?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                        No recent intercepts detected.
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
