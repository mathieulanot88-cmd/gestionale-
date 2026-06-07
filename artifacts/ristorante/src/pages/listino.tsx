import { useState } from "react";
import {
  useGetMenuItems,
  useCreateMenuItem,
  useUpdateMenuItem,
  useDeleteMenuItem,
  getGetMenuItemsQueryKey,
  useListMenuCategories,
  useCreateMenuCategory,
  useUpdateMenuCategory,
  useDeleteMenuCategory,
  getListMenuCategoriesQueryKey,
} from "@workspace/api-client-react";
import type { MenuItem, MenuCategory } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Loader2, BookOpen, ToggleLeft, ToggleRight, Tags } from "lucide-react";
import { cn } from "@/lib/utils";

const CATEGORY_COLORS: Record<string, string> = {
  "Acqua & Bibite": "bg-sky-100 text-sky-800",
  "Vini": "bg-purple-100 text-purple-800",
  "Birre": "bg-amber-100 text-amber-800",
  "Caffè & Digestivi": "bg-orange-100 text-orange-800",
  "Antipasti": "bg-emerald-100 text-emerald-800",
  "Primi": "bg-teal-100 text-teal-800",
  "Secondi": "bg-rose-100 text-rose-800",
  "Dolci": "bg-pink-100 text-pink-800",
  "Cibo": "bg-green-100 text-green-800",
  "Altro": "bg-gray-100 text-gray-700",
};

interface FormState {
  name: string;
  category: string;
  price: string;
  active: boolean;
}

const emptyForm = (defaultCat = "Altro"): FormState => ({ name: "", category: defaultCat, price: "", active: true });

export function Listino() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const itemsQK = getGetMenuItemsQueryKey();
  const catsQK = getListMenuCategoriesQueryKey();

  const { data: items = [], isLoading: itemsLoading } = useGetMenuItems();
  const { data: categories = [], isLoading: catsLoading } = useListMenuCategories();

  const createMutation = useCreateMenuItem();
  const updateMutation = useUpdateMenuItem();
  const deleteMutation = useDeleteMenuItem();
  const createCatMutation = useCreateMenuCategory();
  const updateCatMutation = useUpdateMenuCategory();
  const deleteCatMutation = useDeleteMenuCategory();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [deleteTarget, setDeleteTarget] = useState<MenuItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<MenuCategory | null>(null);
  const [catName, setCatName] = useState("");
  const [catSaving, setCatSaving] = useState(false);
  const [deleteCatTarget, setDeleteCatTarget] = useState<MenuCategory | null>(null);

  const isLoading = itemsLoading || catsLoading;

  const invalidateItems = () => queryClient.invalidateQueries({ queryKey: itemsQK });
  const invalidateCats = () => queryClient.invalidateQueries({ queryKey: catsQK });
  const invalidateAll = () => { invalidateItems(); invalidateCats(); };

  const categoryNames = categories.map(c => c.name);
  const firstCat = categoryNames[0] ?? "Altro";

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm(firstCat));
    setDialogOpen(true);
  };

  const openEdit = (item: MenuItem) => {
    setEditing(item);
    setForm({ name: item.name, category: item.category, price: String(item.price), active: item.active });
    setDialogOpen(true);
  };

  const handleSave = () => {
    const price = parseFloat(form.price.replace(",", "."));
    if (!form.name.trim()) { toast({ variant: "destructive", title: "Inserisci un nome" }); return; }
    if (isNaN(price) || price < 0) { toast({ variant: "destructive", title: "Prezzo non valido" }); return; }

    setSaving(true);
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, data: { name: form.name.trim(), category: form.category, price, active: form.active } },
        {
          onSuccess: () => { invalidateItems(); setDialogOpen(false); setSaving(false); },
          onError: () => { toast({ variant: "destructive", title: "Errore salvataggio" }); setSaving(false); },
        }
      );
    } else {
      createMutation.mutate(
        { data: { name: form.name.trim(), category: form.category, price, active: form.active } },
        {
          onSuccess: () => { invalidateItems(); setDialogOpen(false); setSaving(false); },
          onError: () => { toast({ variant: "destructive", title: "Errore creazione" }); setSaving(false); },
        }
      );
    }
  };

  const handleToggleActive = (item: MenuItem) => {
    updateMutation.mutate(
      { id: item.id, data: { active: !item.active } },
      { onSuccess: invalidateItems }
    );
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteMutation.mutate(
      { id: deleteTarget.id },
      {
        onSuccess: () => { invalidateItems(); setDeleteTarget(null); },
        onError: () => toast({ variant: "destructive", title: "Errore eliminazione" }),
      }
    );
  };

  const openAddCat = () => {
    setEditingCat(null);
    setCatName("");
    setCatDialogOpen(true);
  };

  const openEditCat = (cat: MenuCategory) => {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatDialogOpen(true);
  };

  const handleSaveCat = () => {
    const trimmed = catName.trim();
    if (!trimmed) { toast({ variant: "destructive", title: "Inserisci un nome per la categoria" }); return; }

    setCatSaving(true);
    if (editingCat) {
      updateCatMutation.mutate(
        { id: editingCat.id, data: { name: trimmed } },
        {
          onSuccess: () => { invalidateAll(); setCatDialogOpen(false); setCatSaving(false); },
          onError: () => { toast({ variant: "destructive", title: "Errore rinomina categoria" }); setCatSaving(false); },
        }
      );
    } else {
      createCatMutation.mutate(
        { data: { name: trimmed } },
        {
          onSuccess: () => { invalidateCats(); setCatDialogOpen(false); setCatSaving(false); },
          onError: () => { toast({ variant: "destructive", title: "Categoria già esistente o errore" }); setCatSaving(false); },
        }
      );
    }
  };

  const handleDeleteCat = () => {
    if (!deleteCatTarget) return;
    deleteCatMutation.mutate(
      { id: deleteCatTarget.id },
      {
        onSuccess: () => { invalidateAll(); setDeleteCatTarget(null); },
        onError: () => toast({ variant: "destructive", title: "Errore eliminazione categoria" }),
      }
    );
  };

  const grouped = categoryNames.reduce<Record<string, MenuItem[]>>((acc, cat) => {
    const catItems = items.filter(i => i.category === cat);
    if (catItems.length > 0) acc[cat] = catItems;
    return acc;
  }, {});
  const knownCats = new Set(categoryNames);
  const otherCats = [...new Set(items.map(i => i.category))].filter(c => !knownCats.has(c));
  for (const cat of otherCats) {
    grouped[cat] = items.filter(i => i.category === cat);
  }

  const totalActive = items.filter(i => i.active).length;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold font-serif text-foreground flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary" />
            Listino
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {items.length} voci &middot; {totalActive} attive
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={openAddCat} className="gap-2">
            <Tags className="w-4 h-4" />
            Categorie
          </Button>
          <Button onClick={openAdd} className="gap-2">
            <Plus className="w-4 h-4" />
            Aggiungi voce
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-20 bg-muted/20 rounded-xl border border-dashed">
          <BookOpen className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">Nessuna voce nel listino.</p>
          <p className="text-muted-foreground text-xs mt-1">Aggiungi la prima voce per iniziare.</p>
          <Button onClick={openAdd} variant="outline" className="mt-4 gap-2">
            <Plus className="w-4 h-4" /> Aggiungi voce
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([cat, catItems]) => (
            <div key={cat}>
              <div className="flex items-center gap-2 mb-2">
                <span className={cn("text-xs font-semibold px-2.5 py-1 rounded-full", CATEGORY_COLORS[cat] ?? "bg-gray-100 text-gray-700")}>
                  {cat}
                </span>
                <span className="text-xs text-muted-foreground">{catItems.length} voci</span>
              </div>
              <div className="rounded-xl border overflow-x-auto">
                <table className="w-full text-sm min-w-[400px]">
                  <thead>
                    <tr className="bg-muted/40 border-b">
                      <th className="text-left px-4 py-2 font-medium text-muted-foreground">Nome</th>
                      <th className="text-right px-4 py-2 font-medium text-muted-foreground">Prezzo</th>
                      <th className="text-center px-4 py-2 font-medium text-muted-foreground">Stato</th>
                      <th className="px-4 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {catItems.map(item => (
                      <tr key={item.id} className={cn("group transition-colors hover:bg-muted/20", !item.active && "opacity-50")}>
                        <td className="px-4 py-3 font-medium">{item.name}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-primary">
                          {item.price === 0 ? "—" : `€ ${item.price.toFixed(2)}`}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(item)}
                            className="inline-flex items-center gap-1 text-xs rounded-full px-2.5 py-0.5 transition-colors"
                            title={item.active ? "Clicca per disattivare" : "Clicca per attivare"}
                          >
                            {item.active ? (
                              <>
                                <ToggleRight className="w-4 h-4 text-emerald-600" />
                                <span className="text-emerald-700 font-medium">Attiva</span>
                              </>
                            ) : (
                              <>
                                <ToggleLeft className="w-4 h-4 text-muted-foreground" />
                                <span className="text-muted-foreground">Inattiva</span>
                              </>
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1 justify-end opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-primary/10 hover:text-primary transition-colors"
                              title="Modifica"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-destructive/10 hover:text-destructive transition-colors"
                              title="Elimina"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit menu item dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editing ? "Modifica voce" : "Nuova voce"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-name">Nome</Label>
              <Input
                id="item-name"
                placeholder="es. Vino rosso della casa"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                onKeyDown={e => { if (e.key === "Enter") handleSave(); }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Categoria</Label>
              <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categoryNames.map(c => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-price">Prezzo (€)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">€</span>
                <Input
                  id="item-price"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={form.price}
                  onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                  onKeyDown={e => { if (e.key === "Enter") handleSave(); }}
                  className="pl-7"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Annulla</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {editing ? "Salva" : "Aggiungi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete menu item confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={open => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare "{deleteTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. La voce verrà rimossa dal listino.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Category management dialog */}
      <Dialog open={catDialogOpen} onOpenChange={open => { setCatDialogOpen(open); if (!open) { setEditingCat(null); setCatName(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Tags className="w-5 h-5" />
              Gestione categorie
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {categories.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Nessuna categoria.</p>
              ) : (
                categories.map(cat => (
                  <div key={cat.id} className="flex items-center justify-between rounded-lg border px-3 py-2 bg-muted/20">
                    <span className="text-sm font-medium">{cat.name}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditCat(cat)}
                        className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-primary/10 hover:text-primary transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        title={cat.name === "Altro" ? "Categoria riservata" : "Rinomina"}
                        disabled={cat.name === "Altro"}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteCatTarget(cat)}
                        className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-destructive/10 hover:text-destructive transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        title={cat.name === "Altro" ? "Categoria riservata" : "Elimina"}
                        disabled={cat.name === "Altro"}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t pt-4 space-y-2">
              <Label htmlFor="cat-name">
                {editingCat ? `Rinomina "${editingCat.name}"` : "Nuova categoria"}
              </Label>
              <div className="flex gap-2">
                <Input
                  id="cat-name"
                  placeholder="Nome categoria"
                  value={catName}
                  onChange={e => setCatName(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") handleSaveCat(); }}
                />
                <Button onClick={handleSaveCat} disabled={catSaving} className="shrink-0">
                  {catSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : editingCat ? "Rinomina" : <><Plus className="w-4 h-4 mr-1" />Aggiungi</>}
                </Button>
              </div>
              {editingCat && (
                <button
                  type="button"
                  className="text-xs text-muted-foreground underline"
                  onClick={() => { setEditingCat(null); setCatName(""); }}
                >
                  Annulla rinomina
                </button>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCatDialogOpen(false)}>Chiudi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete category confirm */}
      <AlertDialog open={!!deleteCatTarget} onOpenChange={open => { if (!open) setDeleteCatTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare la categoria "{deleteCatTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Tutti gli articoli in questa categoria verranno spostati automaticamente in "Altro".
              Questa azione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteCat}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina categoria
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
