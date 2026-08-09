import { Layout } from "@/components/layout";
import { AlertCircle } from "lucide-react";
import { Link } from "wouter";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <Layout>
      <div className="flex flex-col items-center justify-center min-h-[80vh] text-center space-y-4">
        <AlertCircle className="w-16 h-16 text-destructive opacity-80" />
        <h1 className="text-4xl font-mono font-bold uppercase tracking-widest">404 - Not Found</h1>
        <p className="text-muted-foreground font-mono max-w-md">
          The requested coordinate or endpoint does not exist within the current surveillance matrix.
        </p>
        <Link 
          href="/" 
          className={buttonVariants({ variant: "outline", className: "mt-4 font-mono uppercase" })}
        >
          Return to Dashboard
        </Link>
      </div>
    </Layout>
  );
}
