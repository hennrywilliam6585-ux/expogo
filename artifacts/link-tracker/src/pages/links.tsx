import { useState } from "react";
import { useLocation } from "wouter";
import { 
  useListLinks, 
  useCreateLink, 
  useDeleteLink, 
  getListLinksQueryKey 
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2, Copy, Link as LinkIcon, BarChart3, Globe } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

export default function LinksPage() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [redirectUrl, setRedirectUrl] = useState("");
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: links, isLoading } = useListLinks();
  const createLink = useCreateLink();
  const deleteLink = useDeleteLink();

  const [_, setLocation] = useLocation();

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    createLink.mutate(
      { data: { name, slug, redirectUrl } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListLinksQueryKey() });
          setOpen(false);
          setName("");
          setSlug("");
          setRedirectUrl("");
          toast({
            title: "Endpoint established",
            description: "New tracking link has been created and is active.",
          });
        },
        onError: (err: any) => {
          toast({
            title: "Operation Failed",
            description: err?.response?.data?.error || "Failed to create endpoint",
            variant: "destructive",
          });
        }
      }
    );
  };

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (confirm("Terminate this tracking endpoint? All associated telemetry will be lost.")) {
      deleteLink.mutate(
        { id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListLinksQueryKey() });
            toast({
              title: "Endpoint terminated",
              description: "Tracking link successfully removed.",
            });
          }
        }
      );
    }
  };

  const handleCopy = (slug: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}/api/track/${slug}`;
    navigator.clipboard.writeText(url);
    toast({
      title: "URL Copied",
      description: "Tracking endpoint copied to clipboard.",
    });
  };

  return (
    <Layout>
      <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <h1 className="text-3xl font-sans font-bold tracking-tight text-foreground flex items-center gap-3">
              <LinkIcon className="w-8 h-8 text-primary" />
              TRACKING ENDPOINTS
            </h1>
            <p className="text-muted-foreground mt-2 font-mono text-sm max-w-2xl">
              Manage configured tracking links and their destination coordinates.
            </p>
          </div>
          
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="font-mono gap-2 border border-primary/50 shadow-[0_0_10px_rgba(0,229,255,0.2)]">
                <Plus className="w-4 h-4" />
                INITIATE ENDPOINT
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] border-primary/30">
              <form onSubmit={handleCreate}>
                <DialogHeader>
                  <DialogTitle className="font-mono uppercase tracking-widest text-primary">New Endpoint Config</DialogTitle>
                  <DialogDescription>
                    Configure a new proxy URL to track incoming vectors before redirecting.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="name" className="font-mono text-xs uppercase text-muted-foreground">Target Identifier</Label>
                    <Input
                      id="name"
                      placeholder="e.g. Q3 Campaign"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className="font-mono"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="slug" className="font-mono text-xs uppercase text-muted-foreground">Endpoint Path (Slug)</Label>
                    <Input
                      id="slug"
                      placeholder="q3-promo-link"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      required
                      pattern="^[a-z0-9-]+$"
                      title="Only lowercase letters, numbers, and hyphens"
                      className="font-mono"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="redirectUrl" className="font-mono text-xs uppercase text-muted-foreground">Destination URI</Label>
                    <Input
                      id="redirectUrl"
                      placeholder="https://example.com/target"
                      type="url"
                      value={redirectUrl}
                      onChange={(e) => setRedirectUrl(e.target.value)}
                      required
                      className="font-mono"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={createLink.isPending} className="font-mono uppercase w-full">
                    {createLink.isPending ? "Configuring..." : "Deploy Endpoint"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </header>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-[200px] w-full" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {links?.length === 0 ? (
              <div className="col-span-full py-12 text-center border border-dashed border-border rounded-lg bg-muted/5">
                <Globe className="w-12 h-12 text-muted-foreground mx-auto opacity-20 mb-4" />
                <h3 className="font-mono text-lg text-foreground">NO ACTIVE ENDPOINTS</h3>
                <p className="text-sm text-muted-foreground mt-2 max-w-sm mx-auto">
                  The system is currently dormant. Deploy a tracking endpoint to begin telemetry collection.
                </p>
              </div>
            ) : (
              links?.map((link) => (
                <Card 
                  key={link.id}
                  onClick={() => setLocation(`/links/${link.id}`)}
                  className="hover:border-primary/50 transition-colors cursor-pointer flex flex-col h-full bg-card hover:bg-card/80 group"
                >
                  <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-lg text-primary">{link.name}</CardTitle>
                          <CardDescription className="font-mono text-xs mt-1 opacity-70">
                            /{link.slug}
                          </CardDescription>
                        </div>
                        <div className="bg-primary/10 text-primary font-mono px-2 py-1 rounded text-xs flex items-center gap-1 border border-primary/20">
                          <BarChart3 className="w-3 h-3" />
                          {link.visitCount}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1">
                      <div className="text-xs text-muted-foreground font-mono truncate border-l-2 border-muted pl-2 py-1 mt-2">
                        {link.redirectUrl}
                      </div>
                      <div className="text-[10px] text-muted-foreground font-mono mt-4 opacity-50 uppercase tracking-widest">
                        Created {format(new Date(link.createdAt), 'MMM dd, yyyy')}
                      </div>
                    </CardContent>
                  <CardFooter className="pt-4 border-t border-border/50 flex items-center justify-between gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button 
                      variant="secondary" 
                      size="sm" 
                      className="font-mono text-xs gap-1 flex-1"
                      onClick={(e) => handleCopy(link.slug, e)}
                    >
                      <Copy className="w-3 h-3" /> Copy URL
                    </Button>
                    <Button 
                      variant="destructive" 
                      size="icon" 
                      className="w-9 h-9 shrink-0"
                      onClick={(e) => handleDelete(link.id, e)}
                      disabled={deleteLink.isPending}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </CardFooter>
                </Card>
              ))
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}
