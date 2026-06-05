import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Layout } from "@/components/layout";

import { Dashboard } from "@/pages/dashboard";
import { MapView } from "@/pages/map";
import { Reservations } from "@/pages/reservations";
import { ReservationForm } from "@/pages/reservation-form";
import { KitchenSummary } from "@/pages/kitchen-summary";
import { Listino } from "@/pages/listino";
import { Statistiche } from "@/pages/statistiche";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/mappa" component={MapView} />
        <Route path="/prenotazioni" component={Reservations} />
        <Route path="/prenotazioni/nuova" component={ReservationForm} />
        <Route path="/prenotazioni/:id" component={ReservationForm} />
        <Route path="/cucina" component={KitchenSummary} />
        <Route path="/listino" component={Listino} />
        <Route path="/statistiche" component={Statistiche} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
