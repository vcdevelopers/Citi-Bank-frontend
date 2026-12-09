import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api } from '@/api/client';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { FileSpreadsheet, Gavel, ShoppingBag, Receipt, ArrowRight, CheckCircle2 } from 'lucide-react';

export default function VendorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadVendorDashboard = async () => {
      try {
        const res = await api.get('reports/vendor-dashboard/');
        setData(res);
      } catch (err) {
        console.error('Failed to load vendor dashboard:', err);
      } finally {
        setLoading(false);
      }
    };
    loadVendorDashboard();
  }, []);

  const stats = data?.stats || {};
  const vendor = data?.vendor || { name: user?.name || 'Vendor', email: user?.email || '' };

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              Welcome, {vendor.name}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Vendor Portal — View your invited RFQs, live auctions, purchase orders, and invoices.
            </p>
          </div>
          <Badge variant="outline" className="self-start sm:self-center gap-1.5 px-3 py-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            {vendor.status?.toUpperCase() || 'ACTIVE'} VENDOR
          </Badge>
        </div>

        {/* Vendor KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="cursor-pointer hover:bg-muted/30 transition-colors" onClick={() => navigate('/tendering/rfq')}>
            <CardContent className="pt-6 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-blue-500/10"><FileSpreadsheet className="h-5 w-5 text-blue-600" /></div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Invited RFQs</p>
                <p className="text-2xl font-bold">{loading ? '...' : (stats.invited_rfqs ?? 0)}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover:bg-muted/30 transition-colors" onClick={() => navigate('/procurement/auctions')}>
            <CardContent className="pt-6 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-emerald-500/10"><Gavel className="h-5 w-5 text-emerald-600" /></div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Live Auctions</p>
                <p className="text-2xl font-bold">{loading ? '...' : (stats.live_auctions ?? 0)}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover:bg-muted/30 transition-colors" onClick={() => navigate('/orders')}>
            <CardContent className="pt-6 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-amber-500/10"><ShoppingBag className="h-5 w-5 text-amber-600" /></div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">My Purchase Orders</p>
                <p className="text-2xl font-bold">{loading ? '...' : (stats.purchase_orders ?? 0)}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover:bg-muted/30 transition-colors" onClick={() => navigate('/billing')}>
            <CardContent className="pt-6 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-purple-500/10"><Receipt className="h-5 w-5 text-purple-600" /></div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Total PO Value</p>
                <p className="text-2xl font-bold">₹{Number(stats.total_po_value || 0).toLocaleString('en-IN')}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Invited RFQs */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle>My Invited RFQs</CardTitle>
                <CardDescription>Tenders you are invited to bid on</CardDescription>
              </div>
              <Button size="sm" variant="ghost" onClick={() => navigate('/tendering/rfq')} className="gap-1">
                View All <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="pl-4">RFQ</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead className="pr-4 text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.recent_rfqs || []).length === 0 ? (
                    <TableRow><TableCell colSpan={3} className="text-center py-6 text-muted-foreground">No invited RFQs yet.</TableCell></TableRow>
                  ) : (data?.recent_rfqs || []).map((r: any) => (
                    <TableRow key={r.id} className="cursor-pointer hover:bg-muted/30" onClick={() => navigate(`/rfqs/${r.id}`)}>
                      <TableCell className="pl-4">
                        <div className="font-medium text-sm">{r.title}</div>
                        <div className="text-xs font-mono text-muted-foreground">{r.id}</div>
                      </TableCell>
                      <TableCell className="text-xs">{r.bid_due_date}</TableCell>
                      <TableCell className="pr-4 text-right"><Badge variant="outline">{r.status}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* My Purchase Orders */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle>My Purchase Orders</CardTitle>
                <CardDescription>Orders awarded to your account</CardDescription>
              </div>
              <Button size="sm" variant="ghost" onClick={() => navigate('/orders')} className="gap-1">
                View All <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="pl-4">PO Number</TableHead>
                    <TableHead>Net Value</TableHead>
                    <TableHead className="pr-4 text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.recent_pos || []).length === 0 ? (
                    <TableRow><TableCell colSpan={3} className="text-center py-6 text-muted-foreground">No purchase orders yet.</TableCell></TableRow>
                  ) : (data?.recent_pos || []).map((po: any) => (
                    <TableRow key={po.id} className="cursor-pointer hover:bg-muted/30" onClick={() => navigate(`/orders/${po.id}`)}>
                      <TableCell className="pl-4 font-mono text-xs font-semibold">{po.id}</TableCell>
                      <TableCell className="font-medium">₹{Number(po.net_value || 0).toLocaleString('en-IN')}</TableCell>
                      <TableCell className="pr-4 text-right"><Badge variant="secondary">{po.status}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
