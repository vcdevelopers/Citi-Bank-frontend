import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/hooks/use-toast';
import { api } from '@/api/client';
import { useAuth } from '@/contexts/AuthContext';
import { usePermissions } from '@/hooks/usePermissions';
import { Play, Pause, Clock, Plus, Trophy, ShieldAlert, CheckCircle2, Gavel, Calendar, Users, Maximize2, ArrowLeft } from 'lucide-react';

export default function AuctionsPage() {
  const { user } = useAuth();
  const { canCreate, canEdit } = usePermissions('procurement:auctions');
  const isVendor = (user?.role || '').toLowerCase() === 'vendor' || ((user as any)?.profile?.role?.role_name || '').toLowerCase() === 'vendor';

  const [auctions, setAuctions] = useState<any[]>([]);
  const [indents, setIndents] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [selectedAuctionId, setSelectedAuctionId] = useState<string | null>(null);
  const [isFullPageRoom, setIsFullPageRoom] = useState(false);
  const [liveRoom, setLiveRoom] = useState<any>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // Create Auction Form
  const [linkedIndentId, setLinkedIndentId] = useState('');
  const [title, setTitle] = useState('');
  const [auctionMode, setAuctionMode] = useState<'upward' | 'reverse'>('upward');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [reservePrice, setReservePrice] = useState('');
  const [minBidStep, setMinBidStep] = useState('100');
  const [autoExtendMinutes, setAutoExtendMinutes] = useState('2');
  const [selectedVendors, setSelectedVendors] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  // Vendor Bid Input
  const [bidAmount, setBidAmount] = useState('');
  const [placingBid, setPlacingBid] = useState(false);
  const [bidError, setBidError] = useState<string | null>(null);

  // Award & Create PO Dialog State
  const [awardingEntry, setAwardingEntry] = useState<any | null>(null);
  const [awardGstPercent, setAwardGstPercent] = useState('18');
  const [awardPaymentTerms, setAwardPaymentTerms] = useState('Net 30 Days');
  const [awardDeliveryDate, setAwardDeliveryDate] = useState('');
  const [awardRemarks, setAwardRemarks] = useState('');
  const [awarding, setAwarding] = useState(false);

  const fetchAuctions = async () => {
    try {
      const res = await api.get('auctions/');
      const list = Array.isArray(res) ? res : (res?.results ?? []);
      setAuctions(list);
    } catch (err) {
      console.error('Failed to fetch auctions:', err);
    }
  };

  useEffect(() => {
    fetchAuctions();
    if (!isVendor) {
      api.get('requisitions/indents/').then((res) => {
        const list = Array.isArray(res) ? res : (res?.results ?? []);
        setIndents(list.filter((i: any) => i.status === 'approved'));
      }).catch(() => {});
      api.get('vendors/').then((res) => {
        const list = Array.isArray(res) ? res : (res?.results ?? []);
        setVendors(list.filter((v: any) => v.status === 'active' || !v.status));
      }).catch(() => {});
    }
  }, [isVendor]);

  useEffect(() => {
    if (!selectedAuctionId) return;
    const fetchRoom = async () => {
      try {
        const res = await api.get(`auctions/${selectedAuctionId}/live-room/?vendor_id=${user?.id || ''}`);
        if (res) setLiveRoom(res);
      } catch (err) {
        console.error('Failed to fetch live room:', err);
      }
    };
    fetchRoom();
    const timer = setInterval(fetchRoom, 3000);
    return () => clearInterval(timer);
  }, [selectedAuctionId, user?.id]);

  const handleCreateAuction = async () => {
    if (!title || !startTime || !endTime) {
      toast({ title: 'Validation Error', description: 'Please fill title, start date & time, and end date & time.', variant: 'destructive' });
      return;
    }
    setCreating(true);
    try {
      const invitedVendors = vendors
        .filter((v) => selectedVendors.includes(v.id))
        .map((v) => ({ vendor_id: v.id, vendor_name: v.name }));
      await api.post('auctions/', {
        id: `AUC-${Date.now()}`,
        title,
        rfq_id: linkedIndentId || null,
        auction_mode: auctionMode,
        status: 'scheduled',
        start_time: new Date(startTime).toISOString(),
        end_time: new Date(endTime).toISOString(),
        reserve_price: reservePrice ? parseFloat(reservePrice) : null,
        min_bid_step: parseFloat(minBidStep || '0'),
        auto_extend_minutes: parseInt(autoExtendMinutes || '2', 10),
        vendors: invitedVendors,
      });
      toast({ title: 'Auction Scheduled', description: 'Tap Start Auction when ready to open live bidding.' });
      setIsCreateOpen(false);
      setLinkedIndentId('');
      setTitle('');
      setStartTime('');
      setEndTime('');
      setReservePrice('');
      setSelectedVendors([]);
      fetchAuctions();
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message || 'Failed to create auction', variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  };

  const handleAuctionAction = async (auctionId: string, action: 'start' | 'pause' | 'extend' | 'close') => {
    try {
      await api.post(`auctions/${auctionId}/${action}/`, action === 'extend' ? { minutes: 15 } : {});
      toast({ title: 'Auction Updated', description: `Auction ${action} action completed.` });
      fetchAuctions();
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message || `Failed to ${action} auction`, variant: 'destructive' });
    }
  };

  const handlePlaceBid = async () => {
    if (!selectedAuctionId || !bidAmount) return;
    setBidError(null);
    setPlacingBid(true);
    try {
      await api.post(`auctions/${selectedAuctionId}/place-bid/`, {
        bid_amount: parseFloat(bidAmount),
        vendor_id: user?.id,
        vendor_name: user?.name || user?.email,
      });
      toast({ title: 'Bid Placed', description: `Your bid of ₹${Number(bidAmount).toLocaleString('en-IN')} has been recorded.` });
      setBidAmount('');
    } catch (err: any) {
      const msg = err?.error?.message || err?.response?.data?.error?.message || err?.message || 'Unable to place bid.';
      setBidError(msg);
      toast({ title: 'Bid Rejected', description: msg, variant: 'destructive' });
    } finally {
      setPlacingBid(false);
    }
  };

  const handleAwardConfirm = async () => {
    if (!selectedAuctionId || !awardingEntry) return;
    setAwarding(true);
    try {
      const res = await api.post(`auctions/${selectedAuctionId}/award/`, {
        vendor_id: awardingEntry.vendor_id,
        vendor_name: awardingEntry.vendor_name,
        winning_amount: awardingEntry.bid_amount,
        gst_percent: parseFloat(awardGstPercent || '18'),
        payment_terms: awardPaymentTerms,
        delivery_date: awardDeliveryDate || undefined,
        remarks: awardRemarks || undefined,
      });
      toast({
        title: 'Auction Awarded & PO Created',
        description: res?.message || `Awarded to ${awardingEntry.vendor_name} and Purchase Order ${res?.po?.id || ''} created.`,
      });
      setAwardingEntry(null);
      fetchAuctions();
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message || 'Failed to award auction', variant: 'destructive' });
    } finally {
      setAwarding(false);
    }
  };

  const liveCount = auctions.filter((a) => a.status === 'live').length;
  const scheduledCount = auctions.filter((a) => a.status === 'scheduled' || a.status === 'paused').length;
  const awardedCount = auctions.filter((a) => a.status === 'awarded').length;

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Live Procurement Auctions</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Configure indent-linked Upward (Highest Wins) and Reverse (Lowest Wins) live auction rooms.
            </p>
          </div>
          {!isVendor && (canCreate || user?.role === 'super_admin' || user?.role === 'admin') && (
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2 shadow-sm">
                  <Plus className="h-4 w-4" /> Create Auction
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Configure New Auction</DialogTitle>
                  <DialogDescription>Link an approved indent, set schedule, mode, reserve price, and invite vendors.</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Link Approved Indent</Label>
                      <Select value={linkedIndentId} onValueChange={(val) => {
                        setLinkedIndentId(val);
                        const ind = indents.find((i) => i.id === val);
                        if (ind) {
                          setTitle(`Auction for ${ind.id} - ${ind.category}`);
                          if (ind.estimated_cost) setReservePrice(String(ind.estimated_cost));
                        }
                      }}>
                        <SelectTrigger><SelectValue placeholder="Optional: Select approved indent" /></SelectTrigger>
                        <SelectContent>
                          {indents.map((ind) => (
                            <SelectItem key={ind.id} value={ind.id}>
                              {ind.id} - {ind.category} (₹{Number(ind.estimated_cost || 0).toLocaleString('en-IN')})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Auction Title <span className="text-destructive">*</span></Label>
                      <Input placeholder="e.g. Scrap Metal Disposal Q4" value={title} onChange={(e) => setTitle(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Auction Mode <span className="text-destructive">*</span></Label>
                      <Select value={auctionMode} onValueChange={(v: any) => setAuctionMode(v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="upward">Upward Auction (Highest Wins)</SelectItem>
                          <SelectItem value="reverse">Reverse Auction (Lowest Wins)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Reserve Price (₹)</Label>
                      <Input type="number" placeholder="Optional" value={reservePrice} onChange={(e) => setReservePrice(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Start Date &amp; Time <span className="text-destructive">*</span></Label>
                      <Input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>End Date &amp; Time <span className="text-destructive">*</span></Label>
                      <Input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Min Bid Step (₹)</Label>
                      <Input type="number" value={minBidStep} onChange={(e) => setMinBidStep(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Auto-Extend (Minutes)</Label>
                      <Input type="number" value={autoExtendMinutes} onChange={(e) => setAutoExtendMinutes(e.target.value)} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Invite Vendors ({selectedVendors.length} selected)</Label>
                    <div className="max-h-36 overflow-y-auto border rounded-lg p-3 space-y-2 bg-muted/20">
                      {vendors.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No active vendors available.</p>
                      ) : vendors.map((v) => (
                        <div key={v.id} className="flex items-center space-x-2">
                          <Checkbox
                            id={`auc-v-${v.id}`}
                            checked={selectedVendors.includes(v.id)}
                            onCheckedChange={(checked) => {
                              setSelectedVendors((prev) =>
                                checked ? [...prev, v.id] : prev.filter((id) => id !== v.id)
                              );
                            }}
                          />
                          <Label htmlFor={`auc-v-${v.id}`} className="text-sm font-normal cursor-pointer">
                            {v.name} <span className="text-xs text-muted-foreground">({v.category || 'General'})</span>
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                    <Button onClick={handleCreateAuction} disabled={creating}>{creating ? 'Creating...' : 'Create Auction'}</Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* KPI Summary Cards */}
        {!isFullPageRoom && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-primary/10"><Gavel className="h-5 w-5 text-primary" /></div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Total Auctions</p>
                <p className="text-2xl font-bold">{auctions.length}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-emerald-500/10"><Play className="h-5 w-5 text-emerald-600" /></div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Live Now</p>
                <p className="text-2xl font-bold">{liveCount}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-amber-500/10"><Calendar className="h-5 w-5 text-amber-600" /></div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Scheduled / Paused</p>
                <p className="text-2xl font-bold">{scheduledCount}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-blue-500/10"><Trophy className="h-5 w-5 text-blue-600" /></div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Awarded</p>
                <p className="text-2xl font-bold">{awardedCount}</p>
              </div>
            </CardContent>
          </Card>
        </div>
        )}

        {!isFullPageRoom && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Auctions</CardTitle>
            <CardDescription>Select an auction to open the Live Auction Room.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="pl-6">ID &amp; Indent</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right pr-6">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auctions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">No auctions configured yet.</TableCell>
                  </TableRow>
                ) : auctions.map((a) => (
                  <TableRow key={a.id} className="hover:bg-muted/30">
                    <TableCell className="pl-6">
                      <div className="font-mono text-xs font-semibold">{a.id}</div>
                      {a.rfq_id && <div className="text-[11px] text-muted-foreground">{a.rfq_id}</div>}
                    </TableCell>
                    <TableCell className="font-medium">{a.title}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{a.auction_mode === 'upward' ? 'Upward (Highest Wins)' : 'Reverse (Lowest Wins)'}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <div>{new Date(a.start_time).toLocaleString()}</div>
                      <div>to {new Date(a.end_time).toLocaleString()}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={a.status === 'live' ? 'default' : 'secondary'}>{a.status?.toUpperCase()}</Badge>
                    </TableCell>
                    <TableCell className="text-right pr-6">
                      <div className="inline-flex items-center justify-end gap-2">
                        {!isVendor && (canEdit || user?.role === 'super_admin' || user?.role === 'admin') && (
                          <>
                            {(a.status === 'scheduled' || a.status === 'paused') && (
                              <Button size="sm" onClick={() => handleAuctionAction(a.id, 'start')} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white">
                                <Play className="h-3.5 w-3.5" /> Start Auction
                              </Button>
                            )}
                            {a.status === 'live' && (
                              <>
                                <Button size="sm" variant="outline" onClick={() => handleAuctionAction(a.id, 'pause')} className="gap-1.5">
                                  <Pause className="h-3.5 w-3.5" /> Pause
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => handleAuctionAction(a.id, 'extend')} className="gap-1.5">
                                  <Clock className="h-3.5 w-3.5" /> +15m
                                </Button>
                              </>
                            )}
                          </>
                        )}
                        <Button size="sm" variant="outline" onClick={() => setSelectedAuctionId(a.id)}>
                          Enter Room
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        )}

        {selectedAuctionId && liveRoom && (
          <Card className="border-primary/40 shadow-md">
            <CardHeader className="border-b bg-muted/20">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Trophy className="h-5 w-5 text-amber-500" />
                    Live Auction Room: {liveRoom.auction?.title}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Mode: {liveRoom.auction?.auction_mode === 'upward' ? 'Upward Auction (Highest Bid Wins)' : 'Reverse Auction (Lowest Bid Wins)'}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsFullPageRoom(!isFullPageRoom)}
                    className="gap-1.5 whitespace-nowrap"
                  >
                    {isFullPageRoom ? (
                      <>
                        <ArrowLeft className="h-3.5 w-3.5" /> Back to Auctions
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3.5 w-3.5" /> Full Page
                      </>
                    )}
                  </Button>
                  <Badge variant="outline" className="gap-1.5 whitespace-nowrap px-3 py-1">
                    <Users className="h-3.5 w-3.5" /> {liveRoom.total_bidders} Bidders
                  </Badge>
                  <Badge variant={liveRoom.auction?.status === 'live' ? 'default' : 'secondary'} className="whitespace-nowrap px-3 py-1">
                    {liveRoom.auction?.status === 'live' && liveRoom.time_remaining_seconds > 0
                      ? (() => {
                          const totalSec = liveRoom.time_remaining_seconds;
                          const hrs = Math.floor(totalSec / 3600);
                          const mins = Math.floor((totalSec % 3600) / 60);
                          const secs = totalSec % 60;
                          return hrs > 0
                            ? `${hrs}h ${mins}m ${secs}s remaining`
                            : `${mins}m ${secs}s remaining`;
                        })()
                      : liveRoom.auction?.status?.toUpperCase()}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              {isVendor ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-lg border bg-muted/30">
                      <p className="text-xs text-muted-foreground uppercase font-semibold">Your Dynamic Rank</p>
                      <p className="text-3xl font-bold text-primary mt-1">{liveRoom.user_rank_label || 'Not Ranked'}</p>
                    </div>
                    <div className="p-4 rounded-lg border bg-muted/30">
                      <p className="text-xs text-muted-foreground uppercase font-semibold">Participating Bidders</p>
                      <p className="text-3xl font-bold mt-1">{liveRoom.total_bidders}</p>
                    </div>
                  </div>
                  {liveRoom.auction?.reserve_price != null && (
                    <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-blue-800 dark:text-blue-300 text-sm font-medium">
                      {liveRoom.auction?.auction_mode === 'upward'
                        ? `Minimum Starting Bid (Reserve Price): ₹${Number(liveRoom.auction.reserve_price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}. Your bid must be at least this amount.`
                        : `Maximum Allowed Bid (Reserve Price): ₹${Number(liveRoom.auction.reserve_price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}.`}
                    </div>
                  )}
                  {liveRoom.user_bid_amount != null && (
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-sm font-medium">
                      {liveRoom.auction?.auction_mode === 'upward'
                        ? `Your Last Bid: ₹${Number(liveRoom.user_bid_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })} • Minimum Next Bid: ₹${(Number(liveRoom.user_bid_amount) + Number(liveRoom.auction?.min_bid_step || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                        : `Your Last Bid: ₹${Number(liveRoom.user_bid_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })} • Maximum Next Bid: ₹${(Number(liveRoom.user_bid_amount) - Number(liveRoom.auction?.min_bid_step || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                    </div>
                  )}
                  {bidError && (
                    <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-sm font-medium">
                      {bidError}
                    </div>
                  )}
                  {liveRoom.auction?.status === 'live' && liveRoom.time_remaining_seconds > 0 ? (
                    <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
                      <div className="flex-1 space-y-1.5">
                        <Label>Enter Your Bid Amount (₹)</Label>
                        <Input type="number" placeholder="Enter bid amount" value={bidAmount} onChange={(e) => setBidAmount(e.target.value)} />
                      </div>
                      <Button onClick={handlePlaceBid} disabled={placingBid || !bidAmount} className="sm:w-40">
                        {placingBid ? 'Submitting...' : 'Place Bid'}
                      </Button>
                    </div>
                  ) : liveRoom.auction?.status === 'awarded' ? (
                    <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-sm flex items-center gap-2 font-medium">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      This auction has concluded and the Purchase Order has been awarded. Thank you for participating.
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 text-amber-800 dark:text-amber-300 text-sm flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      {liveRoom.auction?.status === 'closed' || liveRoom.time_remaining_seconds === 0
                        ? 'This auction has ended. No further bids are accepted.'
                        : 'Bidding is currently paused or scheduled.'}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <h4 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Live Leaderboard</h4>
                  <div className="border rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/40">
                          <TableHead className="pl-4">Rank</TableHead>
                          <TableHead>Vendor</TableHead>
                          <TableHead>Bid Amount</TableHead>
                          <TableHead>Timestamp</TableHead>
                          <TableHead className="text-right pr-4">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(liveRoom.leaderboard || []).length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No bids placed yet.</TableCell>
                          </TableRow>
                        ) : (liveRoom.leaderboard || []).map((entry: any) => (
                          <TableRow key={entry.vendor_id}>
                            <TableCell className="pl-4"><Badge>{entry.rank_label}</Badge></TableCell>
                            <TableCell className="font-medium">{entry.vendor_name}</TableCell>
                            <TableCell className="font-bold">₹{Number(entry.bid_amount).toLocaleString('en-IN')}</TableCell>
                            <TableCell className="text-xs text-muted-foreground">{new Date(entry.timestamp).toLocaleString()}</TableCell>
                            <TableCell className="text-right pr-4">
                              {liveRoom.auction?.status !== 'awarded' && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setAwardingEntry(entry);
                                    setAwardGstPercent('18');
                                    setAwardPaymentTerms('Net 30 Days');
                                    setAwardDeliveryDate('');
                                    setAwardRemarks('');
                                  }}
                                  className="gap-1"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Award &amp; Create PO
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Finalize Award & Create PO Dialog */}
        {awardingEntry && (
          <Dialog open={!!awardingEntry} onOpenChange={(open) => !open && setAwardingEntry(null)}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Finalize Award &amp; Create Purchase Order</DialogTitle>
                <DialogDescription>
                  Review the winning bid and PO terms for {awardingEntry.vendor_name}.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div className="p-3 rounded-lg border bg-muted/30 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Selected Vendor</p>
                    <p className="font-semibold">{awardingEntry.vendor_name} ({awardingEntry.rank_label})</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Winning Base Bid</p>
                    <p className="font-bold text-primary">₹{Number(awardingEntry.bid_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>GST (%)</Label>
                    <Select value={awardGstPercent} onValueChange={setAwardGstPercent}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">0% (Exempt)</SelectItem>
                        <SelectItem value="5">5% GST</SelectItem>
                        <SelectItem value="12">12% GST</SelectItem>
                        <SelectItem value="18">18% GST</SelectItem>
                        <SelectItem value="28">28% GST</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Expected Delivery Date</Label>
                    <Input type="date" value={awardDeliveryDate} onChange={(e) => setAwardDeliveryDate(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Payment Terms</Label>
                  <Input value={awardPaymentTerms} onChange={(e) => setAwardPaymentTerms(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Award Remarks</Label>
                  <Input placeholder="Optional remarks for PO" value={awardRemarks} onChange={(e) => setAwardRemarks(e.target.value)} />
                </div>
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex justify-between items-center text-sm font-semibold">
                  <span>Net PO Value (incl. GST):</span>
                  <span className="text-base text-emerald-700 dark:text-emerald-300">
                    ₹{(Number(awardingEntry.bid_amount) * (1 + (parseFloat(awardGstPercent) || 0) / 100)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" onClick={() => setAwardingEntry(null)}>Cancel</Button>
                  <Button onClick={handleAwardConfirm} disabled={awarding}>
                    {awarding ? 'Creating PO...' : 'Finalize Award & Create PO'}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </MainLayout>
  );
}
