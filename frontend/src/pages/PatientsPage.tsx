import { HudPanel, LiveDot, RiskChip, useTwinStream } from "@/components/aegis/primitives";
import { usePatientContext } from "@/contexts/PatientContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { Activity, Plus, Trash2, Users, Search, Filter, ShieldCheck, User } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocale } from "@/contexts/LocaleContext";

export default function PatientsPage() {
  const { patientId, setPatientId } = usePatientContext();
  const { t } = useLocale();
  const utils = trpc.useUtils();
  const { data: patients, isLoading } = trpc.patients.list.useQuery();
  const { data: allSnapshots } = trpc.twin.all.useQuery(undefined, { refetchInterval: 5000 });
  const createMutation = trpc.patients.create.useMutation({
    onSuccess: data => {
      utils.patients.list.invalidate();
      setPatientId(data.patientId);
      toast.success(`${t("patient")} ${data.patientId} ${t("createdAndActivated")}`);
    },
    onError: e => toast.error(e.message),
  });
  const deleteMutation = trpc.patients.delete.useMutation({
    onMutate: async ({ patientId: pid }) => {
      await utils.patients.list.cancel();
      const prev = utils.patients.list.getData();
      utils.patients.list.setData(undefined, old => old?.filter(p => p.patientId !== pid));
      if (patientId === pid && prev && prev.length > 1) {
        const next = prev.find(p => p.patientId !== pid);
        if (next) setPatientId(next.patientId);
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) utils.patients.list.setData(undefined, ctx.prev);
      toast.error(t("deletePatientFailed"));
    },
    onSettled: () => utils.patients.list.invalidate(),
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    age: "55",
    sex: "Male" as "Male" | "Female",
    weight: "",
    height: "",
    medicalHistory: "",
    diseases: "",
    currentMedications: "",
  });

  function handleCreate() {
    const age = parseInt(form.age, 10);
    if (!form.name.trim() || !age) {
      toast.error(t("nameAgeRequired"));
      return;
    }
    createMutation.mutate({
      name: form.name.trim(),
      age,
      sex: form.sex,
      weight: form.weight ? parseFloat(form.weight) : undefined,
      height: form.height ? parseFloat(form.height) : undefined,
      medicalHistory: form.medicalHistory || undefined,
      diseases: form.diseases || undefined,
      currentMedications: form.currentMedications || undefined,
    });
    setDialogOpen(false);
    setForm({ name: "", age: "55", sex: "Male", weight: "", height: "", medicalHistory: "", diseases: "", currentMedications: "" });
  }

  const snapByPatient = new Map((allSnapshots ?? []).map(s => [s.patientId, s]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">{t("clinicalRegistry")}</h1>
          <p className="mt-1 max-w-xl text-xs text-muted-foreground">
            {t("registrySubtitle")}
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input className="hud !border-0 bg-card/40 pl-9 text-[10px] font-bold uppercase tracking-widest w-full py-5" placeholder={t("searchRegistry")} />
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="w-full whitespace-nowrap px-4 py-5 text-[10px] font-bold uppercase tracking-widest sm:w-auto sm:px-6">
                <Plus className="mr-2 h-4 w-4 shrink-0" />
                {t("registerSubject")}
              </Button>
            </DialogTrigger>
            <DialogContent className="border-primary/20 bg-background/95 backdrop-blur-xl max-w-lg shadow-[0_0_50px_rgba(0,0,0,0.5)]">
              <DialogHeader>
                <DialogTitle className="font-display text-sm font-black tracking-[0.2em] text-primary uppercase">{t("initializeBioNode")}</DialogTitle>
                <DialogDescription className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{t("registerNewPatient")}</DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-4 py-4">
                <div className="col-span-2">
                  <Label className="text-[9px] font-bold uppercase tracking-[0.2em] text-primary mb-2 block">{t("legalName")}</Label>
                  <Input className="hud !border-0 bg-card/50 py-6" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder={t("enterSubjectName")} />
                </div>
                <div>
                  <Label className="text-[9px] font-bold uppercase tracking-[0.2em] text-primary mb-2 block">{t("ageYears")}</Label>
                  <Input type="number" className="hud !border-0 bg-card/50 py-6" value={form.age} onChange={e => setForm({ ...form, age: e.target.value })} />
                </div>
                <div>
                  <Label className="text-[9px] font-bold uppercase tracking-[0.2em] text-primary mb-2 block">{t("sexLabel")}</Label>
                  <Select value={form.sex} onValueChange={v => setForm({ ...form, sex: v as "Male" | "Female" })}>
                    <SelectTrigger className="hud !border-0 bg-card/50 py-6"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Male">{t("male")}</SelectItem>
                      <SelectItem value="Female">{t("female")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-[9px] font-bold uppercase tracking-[0.2em] text-primary mb-2 block">{t("weightKg")}</Label>
                  <Input type="number" className="hud !border-0 bg-card/50 py-6" value={form.weight} onChange={e => setForm({ ...form, weight: e.target.value })} />
                </div>
                <div>
                  <Label className="text-[9px] font-bold uppercase tracking-[0.2em] text-primary mb-2 block">{t("heightCm")}</Label>
                  <Input type="number" className="hud !border-0 bg-card/50 py-6" value={form.height} onChange={e => setForm({ ...form, height: e.target.value })} />
                </div>
                <div className="col-span-2">
                  <Label className="text-[9px] font-bold uppercase tracking-[0.2em] text-primary mb-2 block">{t("clinicalConditions")}</Label>
                  <Input className="hud !border-0 bg-card/50 py-6" value={form.diseases} onChange={e => setForm({ ...form, diseases: e.target.value })} placeholder={t("conditionsPlaceholder")} />
                </div>
                <div className="col-span-2">
                  <Label className="text-[9px] font-bold uppercase tracking-[0.2em] text-primary mb-2 block">{t("activeMeds")}</Label>
                  <Input className="hud !border-0 bg-card/50 py-6" value={form.currentMedications} onChange={e => setForm({ ...form, currentMedications: e.target.value })} />
                </div>
              </div>
              <DialogFooter className="pt-4 border-t border-border/20">
                <Button onClick={handleCreate} disabled={createMutation.isPending} className="w-full font-black uppercase tracking-[0.2em] text-[10px] py-7">
                  {createMutation.isPending ? t("syncRegistry") : t("confirmRegistration")}
                </Button>
              </DialogFooter>
            </DialogContent>
            </Dialog>
        </div>
      </div>

      <HudPanel title={t("registryLedger")} accent="cyan">
        <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-primary/10 bg-primary/[0.03] px-3 py-2 text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-foreground md:hidden">
          <span>{t("registryLedger")}</span>
          <span className="text-primary">{t("swipeForMore")}</span>
        </div>
        {isLoading ? (
          <div className="py-20 text-center text-xs text-muted-foreground uppercase tracking-widest animate-pulse">{t("accessingRegistry")}</div>
        ) : !patients || patients.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-20 text-muted-foreground">
            <Users className="h-10 w-10 text-primary/20" />
            <p className="text-[10px] font-bold uppercase tracking-[0.2em]">{t("registryLedgerEmpty")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-sm border border-border/40 bg-card/20 [scrollbar-color:var(--primary)_transparent]">
            <Table className="min-w-[960px]">
              <TableHeader>
                <TableRow className="border-border/40 hover:bg-transparent bg-muted/5">
                  <TableHead className="text-[9px] font-black uppercase tracking-[0.2em] text-primary py-4">{t("subject")}</TableHead>
                  <TableHead className="text-[9px] font-black uppercase tracking-[0.2em] text-primary py-4">{t("biostats")}</TableHead>
                  <TableHead className="text-[9px] font-black uppercase tracking-[0.2em] text-primary py-4">{t("pathology")}</TableHead>
                  <TableHead className="text-right text-[9px] font-black uppercase tracking-[0.2em] text-primary py-4">HR</TableHead>
                  <TableHead className="text-right text-[9px] font-black uppercase tracking-[0.2em] text-primary py-4">BP</TableHead>
                  <TableHead className="text-right text-[9px] font-black uppercase tracking-[0.2em] text-primary py-4">SpO₂</TableHead>
                  <TableHead className="text-right text-[9px] font-black uppercase tracking-[0.2em] text-primary py-4">{t("status")}</TableHead>
                  <TableHead className="text-right text-[9px] font-black uppercase tracking-[0.2em] text-primary py-4">{t("risk")}</TableHead>
                  <TableHead className="text-right text-[9px] font-black uppercase tracking-[0.2em] text-primary py-4">{t("protocol")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {patients.map(p => {
                  const snap = snapByPatient.get(p.patientId);
                  const isActive = patientId === p.patientId;
                  return (
                    <TableRow
                      key={p.patientId}
                      className={`cursor-pointer border-border/20 transition-all ${isActive ? "bg-primary/10 border-l-2 border-l-primary" : "hover:bg-primary/5"}`}
                      onClick={() => setPatientId(p.patientId)}
                    >
                      <TableCell className="py-4">
                        <div className="flex items-center gap-3">
                          <div className={`h-8 w-8 rounded-sm flex items-center justify-center border ${isActive ? "bg-primary/20 border-primary/40" : "bg-card border-border/40"}`}>
                            <User className={`h-4 w-4 ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                          </div>
                          <div>
                            <div className="text-[11px] font-black text-foreground uppercase tracking-wider">{p.name}</div>
                            <div className="text-[9px] font-mono text-primary/60 uppercase">{p.patientId}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest">
                        {p.sex.charAt(0)} · {p.age}Y · {p.weight ?? "—"}KG
                      </TableCell>
                      <TableCell className="max-w-40 truncate text-[10px] font-medium text-muted-foreground uppercase tracking-widest italic">
                        {p.diseases ?? t("healthy")}
                      </TableCell>
                      <TableCell className="text-right font-mono text-[11px] font-bold text-foreground">{snap ? Math.round(snap.vitals.heartRate) : "—"}</TableCell>
                      <TableCell className="text-right font-mono text-[11px] font-bold text-foreground">{snap ? `${Math.round(snap.vitals.systolic)}/${Math.round(snap.vitals.diastolic)}` : "—"}</TableCell>
                      <TableCell className="text-right font-mono text-[11px] font-bold text-foreground">{snap ? snap.vitals.spo2 : "—"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <span className={`text-[9px] font-black uppercase tracking-[0.2em] ${snap?.status === "critical" ? "text-red-400" : snap?.status === "warning" ? "text-amber-400" : "text-green-400"}`}>
                            {snap ? t(snap.status) : t("offline")}
                          </span>
                          <LiveDot color={snap?.status === "critical" ? "red" : snap?.status === "warning" ? "yellow" : "green"} />
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <PatientRisk patientId={p.patientId} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                           <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10"
                            onClick={e => {
                              e.stopPropagation();
                              toast.info(`${t("accessingTelemetry")} ${p.name}`);
                              setPatientId(p.patientId);
                            }}
                          >
                            <Activity className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
                            onClick={e => {
                              e.stopPropagation();
                              if (patients.length <= 1) {
                                toast.error(t("securityAtLeastOne"));
                                return;
                              }
                              deleteMutation.mutate({ patientId: p.patientId });
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </HudPanel>

      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-3 text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60">
          <Activity className="h-3.5 w-3.5 text-primary" />
          {t("realTimeRegistry")}
        </div>
        <div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.3em] text-primary">
          <ShieldCheck className="h-3.5 w-3.5" />
          {t("bioAuthVerified")}
        </div>
      </div>
    </div>
  );
}

function PatientRisk({ patientId }: { patientId: string }) {
  const { snapshot } = useTwinStream(5000);
  const { data: snap } = trpc.twin.byId.useQuery({ patientId }, { refetchInterval: 5000, enabled: patientId !== snapshot?.patientId });
  const current = patientId === snapshot?.patientId ? snapshot : (snap ?? null);
  if (!current) return <span className="text-[9px] font-black text-muted-foreground tracking-widest">—</span>;
  const scores = Object.values(current.organs);
  const reds = scores.filter(s => s < 35).length;
  const oranges = scores.filter(s => s >= 35 && s < 55).length;
  const level: "Low" | "Medium" | "High" =
    reds >= 2 || (reds >= 1 && oranges >= 1) ? "High" : reds >= 1 || oranges >= 2 ? "Medium" : "Low";
  return <RiskChip level={level} className="text-[8px] px-2 py-0.5" />;
}
