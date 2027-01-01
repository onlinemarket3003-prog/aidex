import {
  Armchair,
  Copy,
  Flag,
  Flower2,
  ImagePlus,
  LampFloor,
  LayoutGrid,
  Maximize2,
  Megaphone,
  Minus,
  Move,
  MousePointerClick,
  PackagePlus,
  PartyPopper,
  Pencil,
  Plus,
  Radio,
  Refrigerator,
  RotateCcw,
  RotateCw,
  Rows3,
  ShoppingBasket,
  SquarePen,
  Store,
  Table2,
  Trash2,
  Trees,
  Users,
  X,
} from "lucide-react";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import {
  BANNER_CATALOG,
  BANNER_MAP,
  BANNER_PRESETS,
  BUILTIN_FIXTURES,
  DEFAULT_STORE_SETS,
  DEFAULT_STORE_SIZE,
  DEFAULT_WALL_SIGNS,
  EMPTY_ADMIN_STATE,
  EQUIPMENT_CATALOG,
  EQUIPMENT_MAP,
  MAX_STORE_SIZE,
  MIN_STORE_SIZE,
  STAFF_ROLES,
  STORE_SIZE_PRESETS,
  WALL_SIGN_LABELS,
  clampStorePosition,
  clampStoreSize,
  emptyShelfLevels,
  getProductInfo,
  isSafeImageUrl,
  makeId,
  resolveBuiltinFixture,
  roomBoxForSize,
  type AdminState,
  type BannerKind,
  type BuiltinFixtureId,
  type CustomProduct,
  type CustomStaffMember,
  type EditorTool,
  type EquipmentKind,
  type ProductShape,
  type SelectedTarget,
  type StaffRole,
  type StoreSet,
  type StoreSize,
  type WallSignId,
} from "../sim/admin";
import { PRODUCTS, formatSum } from "../sim/catalog";
import { SHOWCASE_PRODUCTS } from "../sim/layout";

const COLOR_SWATCHES = [
  "#1f4a3a",
  "#c9452f",
  "#3f7fc4",
  "#d99b26",
  "#6b3a78",
  "#6e4a2f",
  "#357042",
  "#e8d9be",
];

const EQUIPMENT_ICONS: Record<EquipmentKind, typeof Refrigerator> = {
  fridge: Refrigerator,
  plant: Trees,
  table: Table2,
  chair: Armchair,
  bench: Armchair,
  lamp: LampFloor,
  stand: Store,
  basket_rack: ShoppingBasket,
  balloons: PartyPopper,
  chalkboard: SquarePen,
  flower_box: Flower2,
};

function compressImage(file: File, max = 420): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Rasmni o‘qib bo‘lmadi"));
    reader.onload = () => {
      const src = typeof reader.result === "string" ? reader.result : "";
      if (!src) {
        reject(new Error("Rasm bo‘sh"));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error("Rasm formati qo‘llab-quvvatlanmaydi"));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const webp = canvas.toDataURL("image/webp", 0.88);
        resolve(webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/png"));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

function toolHint(tool: EditorTool): string {
  switch (tool.kind) {
    case "place_shelf":
      return "Do‘konda bo‘sh joyga bosing · R: burish";
    case "place_equipment":
      return "Do‘konda bo‘sh joyga bosing · R: burish";
    case "place_banner":
      return tool.bannerKind === "wall"
        ? "Istalgan devorga bosib iling"
        : "Do‘konda joyni bosing · R: burish";
    case "place_product_free":
      return "Pol, stol yoki peshtaxtaga bosing · R: burish";
    case "place_product_shelf":
      return "Istalgan javon qavatiga bosing";
    case "move":
      return "Yangi joyni bosing · R: burish · Esc: bekor";
    default:
      return "Obyektni tanlash uchun ustiga bosing";
  }
}

function selectedLabel(selected: SelectedTarget, admin: AdminState): string {
  if (!selected) return "";
  if (selected.kind === "shelf") {
    const s = admin.shelves.find((x) => x.id === selected.id);
    return s?.label || "Qo‘shimcha javon";
  }
  if (selected.kind === "equipment") {
    const e = admin.equipment.find((x) => x.id === selected.id);
    return e?.label || (e ? EQUIPMENT_MAP[e.kind].name : "Jihoz");
  }
  if (selected.kind === "banner") {
    const b = admin.banners.find((x) => x.id === selected.id);
    return b?.title || (b ? BANNER_MAP[b.kind].name : "Banner");
  }
  if (selected.kind === "builtin") {
    return resolveBuiltinFixture(selected.id, admin.builtinFixtureOverrides).label;
  }
  const lp = admin.looseProducts.find((x) => x.id === selected.id);
  return lp ? (getProductInfo(lp.productId, admin.products)?.name ?? "Mahsulot") : "Mahsulot";
}

export function AdminPanel({
  admin,
  tool,
  selected,
  onToolChange,
  onSelectTarget,
  onStartMove,
  onRotateSelected,
  onDuplicateSelected,
  onDeleteSelected,
  onChange,
  onClose,
}: {
  admin: AdminState;
  tool: EditorTool;
  selected: SelectedTarget;
  onToolChange: (tool: EditorTool) => void;
  onSelectTarget: (target: SelectedTarget) => void;
  onStartMove: () => void;
  onRotateSelected: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onChange: (next: AdminState) => void;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const bannerFileRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState("products");
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmClearEq, setConfirmClearEq] = useState(false);

  // Product form (supports both adding and editing existing products)
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [pName, setPName] = useState("");
  const [pPrice, setPPrice] = useState("");
  const [pUnit, setPUnit] = useState("1 dona");
  const [pColor, setPColor] = useState("#1f4a3a");
  const [pShape, setPShape] = useState<ProductShape>("box");
  const [pPromoBadge, setPPromoBadge] = useState("");
  const [pImageData, setPImageData] = useState<string | null>(null);
  const [pImageUrl, setPImageUrl] = useState("");
  const [pError, setPError] = useState("");
  const [showBuiltins, setShowBuiltins] = useState(true);
  const [builtinPriceDrafts, setBuiltinPriceDrafts] = useState<Record<string, string>>({});

  // Shelf form (supports adding and editing existing shelves)
  const [editingShelfId, setEditingShelfId] = useState<string | null>(null);
  const [sLabel, setSLabel] = useState("");

  // Equipment form (supports adding and editing existing equipment)
  const [editingEquipmentId, setEditingEquipmentId] = useState<string | null>(null);
  const [eKind, setEKind] = useState<EquipmentKind>("fridge");
  const [eLabel, setELabel] = useState("");
  const [eColor, setEColor] = useState(EQUIPMENT_MAP.fridge.defaultColor);

  // Built-in fixed fixtures edit state
  const [editingBuiltinId, setEditingBuiltinId] = useState<BuiltinFixtureId | null>(null);
  const [bfLabel, setBfLabel] = useState("");
  const [bfColor, setBfColor] = useState("#252a32");
  const [showBuiltinsFixtures, setShowBuiltinsFixtures] = useState(true);

  // Banner & decor form (supports both adding and editing existing banners)
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bTitle, setBTitle] = useState("KATTA AKSIYA");
  const [bSubtitle, setBSubtitle] = useState("Tanlangan mahsulotlarga");
  const [bBadge, setBBadge] = useState("-30%");
  const [bColor, setBColor] = useState("#c9452f");
  const [bImageData, setBImageData] = useState<string | null>(null);
  const [bImageUrl, setBImageUrl] = useState("");
  const [bError, setBError] = useState("");
  const [showWallSigns, setShowWallSigns] = useState(false);

  // Staff member form
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [stName, setStName] = useState("");
  const [stRole, setStRole] = useState<StaffRole>("Sotuvchi");
  const [stShirt, setStShirt] = useState("#f2eadb");
  const [stApron, setStApron] = useState("#1f4a3a");
  const [stHair, setStHair] = useState("#231712");
  const [stLongHair, setStLongHair] = useState(false);
  const [stError, setStError] = useState("");

  // Radio set form
  const [setName, setSetName] = useState("");
  const [setItems, setSetItems] = useState("");
  const [setPrice, setSetPrice] = useState("55000");

  const resolvedImage = pImageData || (isSafeImageUrl(pImageUrl) ? pImageUrl.trim() : null);
  const resolvedBannerImage = bImageData || (isSafeImageUrl(bImageUrl) ? bImageUrl.trim() : null);

  const resetProductForm = () => {
    setEditingProductId(null);
    setPName("");
    setPPrice("");
    setPUnit("1 dona");
    setPColor("#1f4a3a");
    setPShape("box");
    setPPromoBadge("");
    setPImageData(null);
    setPImageUrl("");
    setPError("");
  };

  const resetEquipmentForm = () => {
    setEditingEquipmentId(null);
    setEKind("fridge");
    setELabel("");
    setEColor(EQUIPMENT_MAP.fridge.defaultColor);
  };

  const startEditEquipment = (item: AdminState["equipment"][number]) => {
    setEditingEquipmentId(item.id);
    setEKind(item.kind);
    setELabel(item.label);
    setEColor(item.color);
    setActiveTab("equipment");
    onToolChange({ kind: "select" });
    onSelectTarget({ kind: "equipment", id: item.id });
  };

  const handleSaveEquipmentEdit = () => {
    if (!editingEquipmentId) return;
    const nextLabel = eLabel.trim() || EQUIPMENT_MAP[eKind].name;
    onChange({
      ...admin,
      equipment: admin.equipment.map((item) =>
        item.id === editingEquipmentId
          ? { ...item, kind: eKind, label: nextLabel, color: eColor }
          : item,
      ),
    });
    resetEquipmentForm();
    toast.success(`${nextLabel} yangilandi`);
  };

  const resetShelfForm = () => {
    setEditingShelfId(null);
    setSLabel("");
  };

  const startEditShelf = (shelf: AdminState["shelves"][number]) => {
    setEditingShelfId(shelf.id);
    setSLabel(shelf.label);
    setActiveTab("shelves");
    onToolChange({ kind: "select" });
    onSelectTarget({ kind: "shelf", id: shelf.id });
  };

  const handleSaveShelfEdit = () => {
    if (!editingShelfId) return;
    onChange({
      ...admin,
      shelves: admin.shelves.map((s) =>
        s.id === editingShelfId ? { ...s, label: sLabel.trim() } : s,
      ),
    });
    resetShelfForm();
    toast.success("Javon yangilandi");
  };

  const handleSaveBuiltinPrice = (id: string) => {
    const raw = (builtinPriceDrafts[id] ?? "").replace(/\s+/g, "").trim();
    if (!raw) {
      const next = { ...admin.priceOverrides };
      delete next[id];
      onChange({ ...admin, priceOverrides: next });
      toast("Javondagi narx olib tashlandi");
      return;
    }
    const price = Math.round(Number(raw));
    if (!Number.isFinite(price) || price <= 0) {
      toast.error("To‘g‘ri narx kiriting (masalan: 15000)");
      return;
    }
    onChange({
      ...admin,
      priceOverrides: { ...admin.priceOverrides, [id]: price },
    });
    setBuiltinPriceDrafts((prev) => ({ ...prev, [id]: String(price) }));
    toast.success(`Narx saqlandi: ${formatSum(price)}`);
  };

  const handleClearBuiltinPrice = (id: string) => {
    const next = { ...admin.priceOverrides };
    delete next[id];
    onChange({ ...admin, priceOverrides: next });
    setBuiltinPriceDrafts((prev) => ({ ...prev, [id]: "" }));
    toast("Javondagi narx olib tashlandi");
  };

  const startEditProduct = (p: CustomProduct) => {
    setEditingProductId(p.id);
    setPName(p.name);
    setPPrice(String(p.price));
    setPUnit(p.unit);
    setPColor(p.color);
    setPShape(p.shape);
    setPPromoBadge(p.promoBadge ?? "");
    if (p.imageUrl?.startsWith("data:")) {
      setPImageData(p.imageUrl);
      setPImageUrl("");
    } else {
      setPImageData(null);
      setPImageUrl(p.imageUrl ?? "");
    }
    setPError("");
  };

  const resetBannerForm = () => {
    setEditingBannerId(null);
    setBTitle("KATTA AKSIYA");
    setBSubtitle("Tanlangan mahsulotlarga");
    setBBadge("-30%");
    setBColor("#c9452f");
    setBImageData(null);
    setBImageUrl("");
    setBError("");
  };

  const startEditBanner = (b: AdminState["banners"][number]) => {
    setEditingBannerId(b.id);
    setBTitle(b.title);
    setBSubtitle(b.subtitle);
    setBBadge(b.badge);
    setBColor(b.color);
    if (b.imageUrl?.startsWith("data:")) {
      setBImageData(b.imageUrl);
      setBImageUrl("");
    } else {
      setBImageData(null);
      setBImageUrl(b.imageUrl ?? "");
    }
    setBError("");
    onToolChange({ kind: "select" });
    onSelectTarget({ kind: "banner", id: b.id });
  };

  const handleSaveBannerEdit = () => {
    if (!editingBannerId) return;
    if (bImageUrl.trim() && !isSafeImageUrl(bImageUrl)) {
      setBError("Rasm havolasi https:// bilan boshlanishi kerak.");
      return;
    }
    onChange({
      ...admin,
      banners: admin.banners.map((b) =>
        b.id === editingBannerId
          ? {
              ...b,
              title: bTitle.trim(),
              subtitle: bSubtitle.trim(),
              badge: bBadge.trim(),
              color: bColor,
              imageUrl: resolvedBannerImage,
            }
          : b,
      ),
    });
    resetBannerForm();
    toast.success("Banner yangilandi");
  };

  const handleWallSignChange = (
    id: WallSignId,
    patch: Partial<{ title: string; subtitle: string; color: string }>,
  ) => {
    onChange({
      ...admin,
      wallSigns: {
        ...admin.wallSigns,
        [id]: {
          ...admin.wallSigns[id],
          ...patch,
        },
      },
    });
  };

  const resetStaffForm = () => {
    setEditingStaffId(null);
    setStName("");
    setStRole("Sotuvchi");
    setStShirt("#f2eadb");
    setStApron("#1f4a3a");
    setStHair("#231712");
    setStLongHair(false);
    setStError("");
  };

  const handleSaveStaff = (e: FormEvent) => {
    e.preventDefault();
    const name = stName.trim();
    if (name.length < 2) {
      setStError("Xodim ismini kiriting.");
      return;
    }
    const member: CustomStaffMember = {
      id: editingStaffId ?? makeId("staff"),
      name,
      role: stRole,
      shirt: stShirt,
      apron: stApron,
      skin: stLongHair ? "#e5b488" : "#d9a577",
      hair: stHair,
      longHair: stLongHair,
    };
    if (editingStaffId) {
      onChange({
        ...admin,
        staffMembers: admin.staffMembers.map((m) => (m.id === editingStaffId ? member : m)),
      });
      toast.success(`${name} yangilandi`);
    } else {
      onChange({
        ...admin,
        staffMembers: [...admin.staffMembers, member],
      });
      toast.success(`${name} jamoaga qo‘shildi`);
    }
    resetStaffForm();
  };

  const handleAddSet = (e: FormEvent) => {
    e.preventDefault();
    const name = setName.trim();
    const items = setItems.trim();
    const price = Math.round(Number(setPrice));
    if (name.length < 2 || items.length < 2 || !Number.isFinite(price) || price <= 0) return;
    const newSet: StoreSet = {
      id: makeId("set"),
      name,
      items,
      price,
    };
    onChange({ ...admin, sets: [...admin.sets, newSet] });
    setSetName("");
    setSetItems("");
    toast.success(`${name} radioga qo‘shildi`);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPError("Faqat rasm faylini tanlang.");
      return;
    }
    try {
      const compressed = await compressImage(file);
      setPImageData(compressed);
      setPImageUrl("");
      setPError("");
    } catch {
      setPError("Rasmni yuklashda xatolik yuz berdi.");
    } finally {
      e.target.value = "";
    }
  };

  const handleAddProduct = (e: FormEvent) => {
    e.preventDefault();
    const name = pName.trim();
    const price = Math.round(Number(pPrice));
    const unit = pUnit.trim() || "1 dona";
    const promoBadge = pPromoBadge.trim();
    if (name.length < 2) {
      setPError("Mahsulot nomini kiriting.");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setPError("To‘g‘ri narx kiriting.");
      return;
    }
    if (pImageUrl.trim() && !isSafeImageUrl(pImageUrl)) {
      setPError("Rasm havolasi https:// bilan boshlanishi kerak.");
      return;
    }

    if (editingProductId) {
      onChange({
        ...admin,
        products: admin.products.map((p) => {
          if (p.id !== editingProductId) return p;
          const updated: CustomProduct = {
            ...p,
            name,
            unit,
            price,
            color: pColor,
            imageUrl: resolvedImage,
            shape: pShape,
            ...(promoBadge ? { promoBadge } : {}),
          };
          if (!promoBadge) delete updated.promoBadge;
          return updated;
        }),
      });
      resetProductForm();
      toast.success(`${name} yangilandi`);
      return;
    }

    const newProduct: CustomProduct = {
      id: makeId("prod"),
      name,
      unit,
      price,
      color: pColor,
      imageUrl: resolvedImage,
      shape: pShape,
      ...(promoBadge ? { promoBadge } : {}),
      createdAt: Date.now(),
    };

    onChange({
      ...admin,
      products: [newProduct, ...admin.products],
    });
    onToolChange({ kind: "place_product_free", productId: newProduct.id, rot: 0 });
    resetProductForm();
    toast.success(`${name} qo‘shildi — do‘konda joy bosing`);
  };

  const handleDeleteProduct = (id: string) => {
    const nextOverrides: Record<string, string> = {};
    for (const [k, v] of Object.entries(admin.shelfOverrides)) {
      if (v !== id) nextOverrides[k] = v;
    }
    onChange({
      ...admin,
      products: admin.products.filter((p) => p.id !== id),
      shelves: admin.shelves.map((s) => ({
        ...s,
        levels: s.levels.map((lvl) => (lvl === id ? "" : lvl)),
      })),
      looseProducts: admin.looseProducts.filter((lp) => lp.productId !== id),
      shelfOverrides: nextOverrides,
    });
    if (
      (tool.kind === "place_product_free" || tool.kind === "place_product_shelf") &&
      tool.productId === id
    ) {
      onToolChange({ kind: "select" });
    }
  };

  const handlePickEquipmentColor = (color: string) => {
    setEColor(color);
    if (tool.kind === "place_equipment") {
      onToolChange({ ...tool, color });
    }
  };

  const resetBuiltinForm = () => {
    setEditingBuiltinId(null);
    setBfLabel("");
    setBfColor("#252a32");
  };

  const startEditBuiltin = (id: BuiltinFixtureId) => {
    const resolved = resolveBuiltinFixture(id, admin.builtinFixtureOverrides);
    setActiveTab("equipment");
    setShowBuiltinsFixtures(true);
    setEditingEquipmentId(null);
    setEditingBuiltinId(id);
    setBfLabel(resolved.label);
    setBfColor(resolved.color);
    onToolChange({ kind: "select" });
    onSelectTarget({ kind: "builtin", id });
  };

  const handleSaveBuiltinEdit = () => {
    if (!editingBuiltinId) return;
    const prev = admin.builtinFixtureOverrides?.[editingBuiltinId] ?? {};
    onChange({
      ...admin,
      builtinFixtureOverrides: {
        ...admin.builtinFixtureOverrides,
        [editingBuiltinId]: {
          ...prev,
          label: bfLabel.trim() || undefined,
          color: bfColor,
        },
      },
    });
    toast.success("Asosiy jihoz yangilandi");
    resetBuiltinForm();
  };

  const handleToggleBuiltinHidden = (id: BuiltinFixtureId) => {
    const prev = admin.builtinFixtureOverrides?.[id] ?? {};
    const nextHidden = !prev.hidden;
    onChange({
      ...admin,
      builtinFixtureOverrides: {
        ...admin.builtinFixtureOverrides,
        [id]: { ...prev, hidden: nextHidden || undefined },
      },
    });
    if (nextHidden && selected?.kind === "builtin" && selected.id === id) {
      onSelectTarget(null);
    }
    toast(nextHidden ? "Asosiy jihoz olib tashlandi" : "Asosiy jihoz qayta tiklandi");
  };

  const handleResetBuiltinFixture = (id: BuiltinFixtureId) => {
    const next = { ...admin.builtinFixtureOverrides };
    delete next[id];
    onChange({ ...admin, builtinFixtureOverrides: next });
    if (editingBuiltinId === id) resetBuiltinForm();
    toast.success("Jihoz asl holatiga qaytdi");
  };

  const handleBannerFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setBError("Faqat rasm faylini tanlang.");
      return;
    }
    try {
      const compressed = await compressImage(file, 760);
      setBImageData(compressed);
      setBImageUrl("");
      setBError("");
      if (tool.kind === "place_banner") {
        onToolChange({ ...tool, imageUrl: compressed });
      }
    } catch {
      setBError("Rasmni yuklashda xatolik yuz berdi.");
    } finally {
      e.target.value = "";
    }
  };

  const syncBannerTool = (patch: {
    title?: string;
    subtitle?: string;
    badge?: string;
    color?: string;
    imageUrl?: string | null;
  }) => {
    if (tool.kind === "place_banner") {
      onToolChange({ ...tool, ...patch });
    }
  };

  const startPlaceBanner = (kind: BannerKind) => {
    if (tool.kind === "place_banner" && tool.bannerKind === kind) {
      onToolChange({ kind: "select" });
      return;
    }
    if (bImageUrl.trim() && !isSafeImageUrl(bImageUrl)) {
      setBError("Rasm havolasi https:// bilan boshlanishi kerak.");
      return;
    }
    setBError("");
    onToolChange({
      kind: "place_banner",
      bannerKind: kind,
      title: bTitle.trim(),
      subtitle: bSubtitle.trim(),
      badge: bBadge.trim(),
      color: bColor,
      imageUrl: resolvedBannerImage,
      rot: 0,
    });
  };

  const handleResizeStore = (nextRaw: StoreSize) => {
    const nextSize = clampStoreSize(nextRaw);
    if (nextSize.halfW === admin.roomSize.halfW && nextSize.halfD === admin.roomSize.halfD) return;
    const nextBox = roomBoxForSize(nextSize);
    const shelves = admin.shelves.map((s) => {
      const pos = clampStorePosition(s.x, s.z, 0.85, nextBox);
      return pos.x === s.x && pos.z === s.z ? s : { ...s, x: pos.x, z: pos.z };
    });
    const equipment = admin.equipment.map((e) => {
      const pos = clampStorePosition(e.x, e.z, 0.6, nextBox);
      return pos.x === e.x && pos.z === e.z ? e : { ...e, x: pos.x, z: pos.z };
    });
    const banners = admin.banners.map((b) => {
      if (b.kind === "wall") {
        // Keep wall banners flush on whichever wall they are attached to.
        if (Math.abs(Math.sin(b.rot)) < 0.5) {
          const z = b.rot === 0 ? nextBox.minZ + 0.055 : nextBox.maxZ - 0.055;
          const x = Math.max(nextBox.minX + 1.45, Math.min(nextBox.maxX - 1.45, b.x));
          return { ...b, x, z };
        }
        const x = b.rot > 0 ? nextBox.minX + 0.055 : nextBox.maxX - 0.055;
        const z = Math.max(nextBox.minZ + 1.45, Math.min(nextBox.maxZ - 1.45, b.z));
        return { ...b, x, z };
      }
      const pos = clampStorePosition(b.x, b.z, 0.8, nextBox);
      return pos.x === b.x && pos.z === b.z ? b : { ...b, x: pos.x, z: pos.z };
    });
    const looseProducts = admin.looseProducts.map((lp) => {
      const pos = clampStorePosition(lp.x, lp.z, 0.25, nextBox);
      return pos.x === lp.x && pos.z === lp.z ? lp : { ...lp, x: pos.x, z: pos.z };
    });
    onChange({ ...admin, roomSize: nextSize, shelves, equipment, banners, looseProducts });
    toast.success(`Do‘kon o‘lchami: ${nextSize.halfW * 2} × ${nextSize.halfD * 2} m`, {
      id: "store-size",
      duration: 1400,
    });
  };

  const hasAnyData =
    admin.products.length > 0 ||
    admin.shelves.length > 0 ||
    admin.equipment.length > 0 ||
    admin.banners.length > 0 ||
    admin.looseProducts.length > 0 ||
    admin.staffMembers.length > 0 ||
    Object.keys(admin.shelfOverrides).length > 0 ||
    Object.keys(admin.priceOverrides).length > 0 ||
    Object.keys(admin.builtinFixtureOverrides ?? {}).length > 0 ||
    admin.roomSize.halfW !== DEFAULT_STORE_SIZE.halfW ||
    admin.roomSize.halfD !== DEFAULT_STORE_SIZE.halfD;

  const isPlacing = tool.kind !== "select";

  return (
    <>
      {/* Selected item floating action bar centered over the visible 3D store */}
      {selected && tool.kind !== "move" && (
        <div
          className="pointer-events-auto fixed bottom-[calc(46vh+0.6rem)] left-1/2 z-40 flex max-w-[94vw] -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-card/95 px-2 py-1.5 shadow-2xl backdrop-blur md:bottom-5 md:left-[calc((100%-22rem)/2)]"
          role="toolbar"
          aria-label="Tanlangan obyekt amallari"
        >
          <span className="max-w-28 truncate pl-2 pr-1 text-xs font-semibold sm:max-w-36">
            {selectedLabel(selected, admin)}
          </span>
          {(selected.kind === "equipment" ||
            selected.kind === "shelf" ||
            selected.kind === "banner" ||
            selected.kind === "builtin") && (
            <Button
              size="sm"
              variant="secondary"
              className="h-8 rounded-full px-2.5 text-xs"
              title="Tahrirlash"
              onClick={() => {
                if (selected.kind === "equipment") {
                  const eq = admin.equipment.find((x) => x.id === selected.id);
                  if (eq) startEditEquipment(eq);
                } else if (selected.kind === "shelf") {
                  const sh = admin.shelves.find((x) => x.id === selected.id);
                  if (sh) startEditShelf(sh);
                } else if (selected.kind === "banner") {
                  const b = admin.banners.find((x) => x.id === selected.id);
                  if (b) {
                    setActiveTab("decor");
                    startEditBanner(b);
                  }
                } else if (selected.kind === "builtin") {
                  startEditBuiltin(selected.id);
                }
              }}
            >
              <Pencil className="size-3.5" />
              <span className="hidden sm:inline">Tahrirlash</span>
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            className="h-8 rounded-full px-2.5 text-xs"
            onClick={onStartMove}
          >
            <Move className="size-3.5" /> Surish
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="h-8 rounded-full px-2.5 text-xs"
            onClick={onRotateSelected}
            title="Burish (R)"
          >
            <RotateCw className="size-3.5" /> R
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="h-8 rounded-full px-2.5 text-xs"
            onClick={onDuplicateSelected}
            title="Nusxalash"
          >
            <Copy className="size-3.5" />
            <span className="hidden sm:inline">Nusxa</span>
          </Button>
          <Button
            size="sm"
            variant="destructive"
            className="h-8 rounded-full px-2.5 text-xs"
            onClick={onDeleteSelected}
            aria-label="O‘chirish"
            title="O‘chirish (Del)"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      )}

      {/* Slim docked side panel (desktop right, mobile bottom sheet) */}
      <aside
        role="region"
        aria-label="Admin muharrir"
        className="pointer-events-auto fixed inset-x-2 bottom-2 z-40 flex max-h-[45vh] flex-col overflow-hidden rounded-3xl border border-border bg-card/95 shadow-2xl backdrop-blur md:inset-x-auto md:inset-y-3 md:right-3 md:max-h-none md:w-[21.5rem]"
      >
        <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold leading-tight">Admin muharrir</h2>
            <p className="truncate text-[11px] text-muted-foreground">
              Ctrl+Alt · W A S D · Surish: qarash
            </p>
          </div>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 shrink-0 rounded-full"
            aria-label="Admin panelni yopish"
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        </header>

        {/* Active 3D mode indicator */}
        <div
          className={`flex items-center justify-between gap-2 border-b border-border px-4 py-2 text-[11px] font-medium ${
            isPlacing ? "bg-primary/12 text-primary" : "bg-secondary/50 text-muted-foreground"
          }`}
        >
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            <MousePointerClick className="size-3.5 shrink-0" />
            <span className="truncate">{toolHint(tool)}</span>
          </span>
          {isPlacing && (
            <button
              type="button"
              onClick={() => onToolChange({ kind: "select" })}
              className="shrink-0 rounded-full bg-card px-2 py-0.5 text-[11px] font-semibold text-foreground shadow-xs hover:bg-accent"
            >
              Bekor
            </button>
          )}
        </div>

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="border-b border-border px-1.5 pt-2 pb-1.5">
            <TabsList className="grid w-full grid-cols-6 rounded-xl bg-secondary p-0.5">
              <TabsTrigger
                value="products"
                className="shrink-0 flex-col gap-0.5 rounded-lg px-0.5 py-1 text-[9px] font-semibold whitespace-nowrap"
              >
                <PackagePlus className="size-3.5" />
                Tovar
              </TabsTrigger>
              <TabsTrigger
                value="shelves"
                className="shrink-0 flex-col gap-0.5 rounded-lg px-0.5 py-1 text-[9px] font-semibold whitespace-nowrap"
              >
                <LayoutGrid className="size-3.5" />
                Javon
              </TabsTrigger>
              <TabsTrigger
                value="equipment"
                className="shrink-0 flex-col gap-0.5 rounded-lg px-0.5 py-1 text-[9px] font-semibold whitespace-nowrap"
              >
                <Store className="size-3.5" />
                Jihoz
              </TabsTrigger>
              <TabsTrigger
                value="decor"
                className="shrink-0 flex-col gap-0.5 rounded-lg px-0.5 py-1 text-[9px] font-semibold whitespace-nowrap"
              >
                <Megaphone className="size-3.5" />
                Bezak
              </TabsTrigger>
              <TabsTrigger
                value="staff"
                className="shrink-0 flex-col gap-0.5 rounded-lg px-0.5 py-1 text-[9px] font-semibold whitespace-nowrap"
              >
                <Users className="size-3.5" />
                Xodim
              </TabsTrigger>
              <TabsTrigger
                value="store"
                className="shrink-0 flex-col gap-0.5 rounded-lg px-0.5 py-1 text-[9px] font-semibold whitespace-nowrap"
              >
                <Maximize2 className="size-3.5" />
                Do‘kon
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
            {/* MAHSULOTLAR */}
            <TabsContent value="products" className="mt-0 space-y-3">
              <form
                onSubmit={handleAddProduct}
                className="space-y-2.5 rounded-2xl border border-border bg-secondary/35 p-3"
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-dashed border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    {resolvedImage ? (
                      <img
                        src={resolvedImage}
                        alt="Mahsulot rasmi"
                        className="size-full object-contain p-1"
                      />
                    ) : (
                      <span className="flex flex-col items-center gap-0.5 text-[10px] font-medium">
                        <ImagePlus className="size-4" />
                        Rasm
                      </span>
                    )}
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Input
                      value={pName}
                      maxLength={40}
                      placeholder="Mahsulot nomi"
                      className="h-8 select-text rounded-lg bg-card text-xs"
                      onChange={(e) => setPName(e.target.value)}
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <Input
                        type="number"
                        min={100}
                        step={100}
                        required
                        value={pPrice}
                        placeholder="Narxi (so‘m) *"
                        className="h-8 select-text rounded-lg bg-card text-xs tabular-nums"
                        onChange={(e) => setPPrice(e.target.value)}
                      />
                      <Input
                        value={pUnit}
                        maxLength={24}
                        placeholder="1 dona"
                        className="h-8 select-text rounded-lg bg-card text-xs"
                        onChange={(e) => setPUnit(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <Input
                    value={pImageUrl}
                    placeholder="Rasm havolasi https://..."
                    className="col-span-2 h-8 select-text rounded-lg bg-card text-xs"
                    onChange={(e) => {
                      setPImageUrl(e.target.value);
                      if (e.target.value.trim()) setPImageData(null);
                    }}
                  />
                  <Input
                    value={pPromoBadge}
                    maxLength={10}
                    placeholder="Aksiya -20%"
                    className="h-8 select-text rounded-lg bg-card text-center text-[11px] font-semibold"
                    onChange={(e) => setPPromoBadge(e.target.value)}
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        ["box", "Quti"],
                        ["bottle", "Shisha"],
                        ["jar", "Banka"],
                      ] as [ProductShape, string][]
                    ).map(([shape, label]) => (
                      <button
                        key={shape}
                        type="button"
                        onClick={() => setPShape(shape)}
                        className={`h-7 rounded-lg border px-2 text-[11px] font-semibold transition-colors ${
                          pShape === shape
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card hover:bg-accent"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    {COLOR_SWATCHES.slice(0, 4).map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        aria-label={swatch}
                        onClick={() => setPColor(swatch)}
                        style={{ backgroundColor: swatch }}
                        className={`size-5 rounded-full border-2 ${
                          pColor === swatch ? "scale-110 border-foreground" : "border-card"
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      value={pColor}
                      aria-label="Rang tanlash"
                      onChange={(e) => setPColor(e.target.value)}
                      className="size-5 cursor-pointer rounded-full border border-border bg-transparent"
                    />
                  </div>
                </div>

                {resolvedImage && (
                  <button
                    type="button"
                    onClick={() => {
                      setPImageData(null);
                      setPImageUrl("");
                    }}
                    className="text-[11px] font-medium text-destructive hover:underline"
                  >
                    Rasmni olib tashlash
                  </button>
                )}

                {pError && <p className="text-[11px] font-semibold text-destructive">{pError}</p>}

                <div className="flex gap-1.5">
                  {editingProductId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 rounded-full px-3 text-xs"
                      onClick={resetProductForm}
                    >
                      Bekor
                    </Button>
                  )}
                  <Button
                    type="submit"
                    size="sm"
                    className="h-9 flex-1 rounded-full bg-tomato text-xs text-tomato-foreground hover:bg-tomato/90"
                  >
                    {editingProductId ? (
                      <>
                        <Pencil className="size-3.5" /> Saqlash
                      </>
                    ) : (
                      <>
                        <PackagePlus className="size-3.5" /> Qo‘shish va joylashtirish
                      </>
                    )}
                  </Button>
                </div>
              </form>

              {/* Custom products */}
              {admin.products.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Yangi mahsulotlar ({admin.products.length})
                  </p>
                  <ul className="space-y-1.5">
                    {admin.products.map((p) => {
                      const shelfActive =
                        tool.kind === "place_product_shelf" && tool.productId === p.id;
                      const freeActive =
                        tool.kind === "place_product_free" && tool.productId === p.id;
                      return (
                        <li
                          key={p.id}
                          className="space-y-1.5 rounded-xl border border-border bg-card p-2"
                        >
                          <div className="flex items-center gap-2">
                            {p.imageUrl ? (
                              <img
                                src={p.imageUrl}
                                alt={p.name}
                                className="size-9 shrink-0 rounded-lg bg-secondary/50 object-contain p-0.5"
                              />
                            ) : (
                              <span
                                className="grid size-9 shrink-0 place-items-center rounded-lg text-[11px] font-bold text-white"
                                style={{ backgroundColor: p.color }}
                              >
                                {p.name.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="flex items-center gap-1 truncate text-xs font-semibold">
                                <span className="truncate">{p.name}</span>
                                {p.promoBadge && (
                                  <span className="shrink-0 rounded bg-tomato px-1 py-0.2 text-[9px] font-bold text-tomato-foreground">
                                    {p.promoBadge}
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-muted-foreground tabular-nums">
                                {formatSum(p.price)} · {p.unit}
                              </p>
                            </div>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-7 shrink-0 rounded-full text-primary hover:bg-primary/10"
                              aria-label={`${p.name}ni tahrirlash`}
                              onClick={() => startEditProduct(p)}
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-7 shrink-0 rounded-full text-destructive hover:bg-destructive/10"
                              aria-label={`${p.name}ni o‘chirish`}
                              onClick={() => handleDeleteProduct(p.id)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            <Button
                              size="sm"
                              variant={shelfActive ? "default" : "outline"}
                              className="h-7 rounded-lg text-[11px]"
                              onClick={() =>
                                onToolChange(
                                  shelfActive
                                    ? { kind: "select" }
                                    : { kind: "place_product_shelf", productId: p.id },
                                )
                              }
                            >
                              <Rows3 className="size-3" /> Javonga
                            </Button>
                            <Button
                              size="sm"
                              variant={freeActive ? "default" : "outline"}
                              className="h-7 rounded-lg text-[11px]"
                              onClick={() =>
                                onToolChange(
                                  freeActive
                                    ? { kind: "select" }
                                    : { kind: "place_product_free", productId: p.id, rot: 0 },
                                )
                              }
                            >
                              <MousePointerClick className="size-3" /> Erkin
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {/* Built-in products & user-set shelf prices */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setShowBuiltins((v) => !v)}
                  className="text-[11px] font-semibold text-primary hover:underline"
                >
                  {showBuiltins
                    ? "Mahsulot narxlari va joylashni yashirish"
                    : "Mahsulot narxlarini qo‘yish"}
                </button>
                {showBuiltins && (
                  <ul className="space-y-1.5">
                    {Object.values(PRODUCTS).map((p) => {
                      const shelfActive =
                        tool.kind === "place_product_shelf" && tool.productId === p.id;
                      const freeActive =
                        tool.kind === "place_product_free" && tool.productId === p.id;
                      const savedPrice = admin.priceOverrides[p.id];
                      const draft =
                        builtinPriceDrafts[p.id] ?? (savedPrice ? String(savedPrice) : "");
                      return (
                        <li
                          key={p.id}
                          className="space-y-1.5 rounded-xl border border-border bg-card p-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="min-w-0 truncate text-xs font-semibold">
                              {p.name}{" "}
                              <span className="font-normal text-[10px] text-muted-foreground">
                                · {p.unit}
                              </span>
                            </span>
                            <div className="flex shrink-0 gap-1">
                              <Button
                                size="sm"
                                variant={shelfActive ? "default" : "outline"}
                                className="h-6 rounded-md px-2 text-[10px]"
                                onClick={() =>
                                  onToolChange(
                                    shelfActive
                                      ? { kind: "select" }
                                      : { kind: "place_product_shelf", productId: p.id },
                                  )
                                }
                              >
                                Javon
                              </Button>
                              <Button
                                size="sm"
                                variant={freeActive ? "default" : "outline"}
                                className="h-6 rounded-md px-2 text-[10px]"
                                onClick={() =>
                                  onToolChange(
                                    freeActive
                                      ? { kind: "select" }
                                      : { kind: "place_product_free", productId: p.id, rot: 0 },
                                  )
                                }
                              >
                                Erkin
                              </Button>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              min={100}
                              step={100}
                              value={draft}
                              placeholder="Narx qo‘ying..."
                              className="h-7 min-w-0 flex-1 select-text rounded-lg bg-secondary/40 text-xs tabular-nums"
                              onChange={(e) =>
                                setBuiltinPriceDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleSaveBuiltinPrice(p.id);
                                }
                              }}
                            />
                            <Button
                              type="button"
                              size="sm"
                              className="h-7 shrink-0 rounded-lg px-2 text-[10px]"
                              onClick={() => handleSaveBuiltinPrice(p.id)}
                            >
                              Saqlash
                            </Button>
                            {savedPrice !== undefined && (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-7 shrink-0 rounded-lg text-destructive hover:bg-destructive/10"
                                aria-label={`${p.name} narxini olib tashlash`}
                                onClick={() => handleClearBuiltinPrice(p.id)}
                              >
                                <X className="size-3.5" />
                              </Button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {showBuiltins && (
                  <div className="space-y-1.5 pt-2">
                    <p className="text-[11px] font-semibold text-muted-foreground">
                      Orqa javon mahsulotlari ({Object.keys(SHOWCASE_PRODUCTS).length})
                    </p>
                    <ul className="space-y-1.5">
                      {Object.values(SHOWCASE_PRODUCTS).map((p) => {
                        const savedPrice = admin.priceOverrides[p.id];
                        const draft =
                          builtinPriceDrafts[p.id] ?? (savedPrice ? String(savedPrice) : "");
                        return (
                          <li
                            key={p.id}
                            className="space-y-1.5 rounded-xl border border-border bg-card p-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex min-w-0 items-center gap-1.5 truncate text-xs font-semibold">
                                <span
                                  className="size-2.5 shrink-0 rounded-full border border-black/15"
                                  style={{ backgroundColor: p.color }}
                                  aria-hidden
                                />
                                <span className="truncate">{p.name}</span>
                                <span className="shrink-0 font-normal text-[10px] text-muted-foreground">
                                  · {p.unit}
                                </span>
                              </span>
                              <span className="shrink-0 rounded-md bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                Orqa javon
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Input
                                type="number"
                                min={100}
                                step={100}
                                value={draft}
                                placeholder="Narx qo‘ying..."
                                className="h-7 min-w-0 flex-1 select-text rounded-lg bg-secondary/40 text-xs tabular-nums"
                                onChange={(e) =>
                                  setBuiltinPriceDrafts((prev) => ({
                                    ...prev,
                                    [p.id]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleSaveBuiltinPrice(p.id);
                                  }
                                }}
                              />
                              <Button
                                type="button"
                                size="sm"
                                className="h-7 shrink-0 rounded-lg px-2 text-[10px]"
                                onClick={() => handleSaveBuiltinPrice(p.id)}
                              >
                                Saqlash
                              </Button>
                              {savedPrice !== undefined && (
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  className="size-7 shrink-0 rounded-lg text-destructive hover:bg-destructive/10"
                                  aria-label={`${p.name} narxini olib tashlash`}
                                  onClick={() => handleClearBuiltinPrice(p.id)}
                                >
                                  <X className="size-3.5" />
                                </Button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>

              {/* Loose products placed freely */}
              {admin.looseProducts.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Erkin qo‘yilganlar ({admin.looseProducts.length})
                  </p>
                  <ul className="space-y-1">
                    {admin.looseProducts.map((lp) => {
                      const info = getProductInfo(lp.productId, admin.products);
                      const isSel = selected?.kind === "loose" && selected.id === lp.id;
                      return (
                        <li
                          key={lp.id}
                          className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-xs transition-colors ${
                            isSel
                              ? "border-primary bg-primary/10"
                              : "border-border bg-card hover:bg-accent/50"
                          }`}
                        >
                          <button
                            type="button"
                            className="min-w-0 flex-1 truncate text-left font-medium"
                            onClick={() => {
                              onToolChange({ kind: "select" });
                              onSelectTarget({ kind: "loose", id: lp.id });
                            }}
                          >
                            {info?.name ?? lp.productId}
                          </button>
                          <button
                            type="button"
                            aria-label="O‘chirish"
                            onClick={() => {
                              onChange({
                                ...admin,
                                looseProducts: admin.looseProducts.filter((x) => x.id !== lp.id),
                              });
                              if (isSel) onSelectTarget(null);
                            }}
                            className="text-destructive hover:opacity-80"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </TabsContent>

            {/* JAVONLAR */}
            <TabsContent value="shelves" className="mt-0 space-y-3">
              <div className="space-y-2.5 rounded-2xl border border-border bg-secondary/35 p-3">
                <div className="space-y-1">
                  <Label htmlFor="adm-s-label" className="text-xs">
                    Javon nomi (ixtiyoriy)
                  </Label>
                  <Input
                    id="adm-s-label"
                    value={sLabel}
                    maxLength={28}
                    placeholder="Masalan: Aksiya, Ichimliklar"
                    className="h-8 select-text rounded-lg bg-card text-xs"
                    onChange={(e) => setSLabel(e.target.value)}
                  />
                </div>

                <p className="rounded-xl bg-card/80 px-2.5 py-2 text-[11px] text-muted-foreground">
                  Javon bo‘sh qo‘yiladi. Mahsulotlarni keyin «Mahsulot → Javonga» tugmasi bilan
                  xohlagan qavatga terishingiz mumkin.
                </p>

                {editingShelfId ? (
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 rounded-full px-3 text-xs"
                      onClick={resetShelfForm}
                    >
                      Bekor
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 flex-1 rounded-full bg-tomato text-xs text-tomato-foreground hover:bg-tomato/90"
                      onClick={handleSaveShelfEdit}
                    >
                      <Pencil className="size-3.5" /> Javonni saqlash
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant={tool.kind === "place_shelf" ? "secondary" : "default"}
                    className="h-9 w-full rounded-full text-xs"
                    onClick={() =>
                      onToolChange(
                        tool.kind === "place_shelf"
                          ? { kind: "select" }
                          : {
                              kind: "place_shelf",
                              label: sLabel.trim(),
                              levels: emptyShelfLevels(),
                              rot: 0,
                            },
                      )
                    }
                  >
                    <LayoutGrid className="size-3.5" />
                    {tool.kind === "place_shelf"
                      ? "Joylashtirishni bekor qilish"
                      : "Bo‘sh javon qo‘shish"}
                  </Button>
                )}
              </div>

              {admin.shelves.length > 0 && (
                <ul className="space-y-1.5">
                  {admin.shelves.map((s) => {
                    const isSel = selected?.kind === "shelf" && selected.id === s.id;
                    const filledNames = s.levels
                      .filter(Boolean)
                      .map(
                        (id) =>
                          getProductInfo(id, admin.products, admin.priceOverrides)?.name ?? id,
                      );
                    return (
                      <li
                        key={s.id}
                        className={`flex items-center gap-1.5 rounded-xl border p-2 transition-colors ${
                          isSel ? "border-primary bg-primary/10" : "border-border bg-card"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onToolChange({ kind: "select" });
                            onSelectTarget({ kind: "shelf", id: s.id });
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                            <LayoutGrid className="size-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-semibold">
                              {s.label || "Qo‘shimcha javon"}
                            </span>
                            <span className="block truncate text-[10px] text-muted-foreground">
                              {filledNames.length > 0 ? filledNames.join(", ") : "Bo‘sh javon"}
                            </span>
                          </span>
                        </button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-7 shrink-0 rounded-full text-primary hover:bg-primary/10"
                          aria-label="Javonni tahrirlash"
                          onClick={() => startEditShelf(s)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-7 shrink-0 rounded-full text-destructive hover:bg-destructive/10"
                          aria-label="Javonni o‘chirish"
                          onClick={() => {
                            onChange({
                              ...admin,
                              shelves: admin.shelves.filter((x) => x.id !== s.id),
                            });
                            if (isSel) onSelectTarget(null);
                            if (editingShelfId === s.id) resetShelfForm();
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabsContent>

            {/* JIHOZLAR */}
            <TabsContent value="equipment" className="mt-0 space-y-3">
              <div className="space-y-2.5 rounded-2xl border border-border bg-secondary/35 p-3">
                {editingEquipmentId && (
                  <p className="text-[11px] font-semibold text-primary">
                    Jihozni tahrirlash rejimi
                  </p>
                )}
                <Input
                  value={eLabel}
                  maxLength={28}
                  placeholder="Jihoz nomi (ixtiyoriy)"
                  className="h-8 select-text rounded-lg bg-card text-xs"
                  onChange={(e) => {
                    setELabel(e.target.value);
                    if (tool.kind === "place_equipment") {
                      onToolChange({
                        ...tool,
                        label: e.target.value.trim() || EQUIPMENT_MAP[tool.eqKind].name,
                      });
                    }
                  }}
                />

                <div className="flex flex-wrap items-center gap-1.5">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={swatch}
                      onClick={() => handlePickEquipmentColor(swatch)}
                      style={{ backgroundColor: swatch }}
                      className={`size-5 rounded-full border-2 ${
                        eColor === swatch ? "scale-110 border-foreground" : "border-card"
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={eColor}
                    aria-label="Jihoz rangi"
                    onChange={(e) => handlePickEquipmentColor(e.target.value)}
                    className="size-5 cursor-pointer rounded-full border border-border bg-transparent"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {EQUIPMENT_CATALOG.map((item) => {
                    const Icon = EQUIPMENT_ICONS[item.kind];
                    const active = editingEquipmentId
                      ? eKind === item.kind
                      : tool.kind === "place_equipment" && tool.eqKind === item.kind;
                    return (
                      <button
                        key={item.kind}
                        type="button"
                        onClick={() => {
                          if (editingEquipmentId) {
                            setEKind(item.kind);
                            return;
                          }
                          if (active) {
                            onToolChange({ kind: "select" });
                            return;
                          }
                          setEKind(item.kind);
                          setEColor(item.defaultColor);
                          onToolChange({
                            kind: "place_equipment",
                            eqKind: item.kind,
                            label: eLabel.trim() || item.name,
                            color: item.defaultColor,
                            rot: 0,
                          });
                        }}
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition-colors ${
                          active
                            ? "border-primary bg-primary text-primary-foreground shadow-sm"
                            : "border-border bg-card hover:bg-accent"
                        }`}
                      >
                        <Icon className="size-4 shrink-0" />
                        <span className="truncate">{item.name}</span>
                      </button>
                    );
                  })}
                </div>

                {editingEquipmentId && (
                  <div className="flex gap-1.5 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 rounded-full px-3 text-xs"
                      onClick={resetEquipmentForm}
                    >
                      Bekor
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 flex-1 rounded-full bg-tomato text-xs text-tomato-foreground hover:bg-tomato/90"
                      onClick={handleSaveEquipmentEdit}
                    >
                      <Pencil className="size-3.5" /> Saqlash
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="destructive"
                      className="size-9 shrink-0 rounded-full"
                      aria-label="Tanlangan jihozni o‘chirish"
                      onClick={() => {
                        onChange({
                          ...admin,
                          equipment: admin.equipment.filter((x) => x.id !== editingEquipmentId),
                        });
                        if (selected?.kind === "equipment" && selected.id === editingEquipmentId) {
                          onSelectTarget(null);
                        }
                        resetEquipmentForm();
                        toast("Jihoz o‘chirildi");
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                )}
              </div>

              {admin.equipment.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold text-muted-foreground">
                      Qo‘shilgan jihozlar ({admin.equipment.length})
                    </p>
                    {admin.equipment.length > 1 &&
                      (confirmClearEq ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            className="rounded-full bg-destructive px-2 py-0.5 text-[10px] font-semibold text-destructive-foreground"
                            onClick={() => {
                              onChange({ ...admin, equipment: [] });
                              if (selected?.kind === "equipment") onSelectTarget(null);
                              resetEquipmentForm();
                              setConfirmClearEq(false);
                              toast("Barcha qo‘shilgan jihozlar o‘chirildi");
                            }}
                          >
                            Ha
                          </button>
                          <button
                            type="button"
                            className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium"
                            onClick={() => setConfirmClearEq(false)}
                          >
                            Yo‘q
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmClearEq(true)}
                          className="text-[10px] font-semibold text-destructive hover:underline"
                        >
                          Hammasini o‘chirish
                        </button>
                      ))}
                  </div>
                  <ul className="space-y-1.5">
                    {admin.equipment.map((item) => {
                      const Icon = EQUIPMENT_ICONS[item.kind];
                      const isSel = selected?.kind === "equipment" && selected.id === item.id;
                      const isEditing = editingEquipmentId === item.id;
                      return (
                        <li
                          key={item.id}
                          className={`flex items-center gap-1.5 rounded-xl border p-2 transition-colors ${
                            isEditing || isSel
                              ? "border-primary bg-primary/10"
                              : "border-border bg-card"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onToolChange({ kind: "select" });
                              onSelectTarget({ kind: "equipment", id: item.id });
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <span
                              className="grid size-8 shrink-0 place-items-center rounded-lg text-white"
                              style={{ backgroundColor: item.color }}
                            >
                              <Icon className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold">
                                {item.label}
                              </span>
                              <span className="block truncate text-[10px] text-muted-foreground">
                                {EQUIPMENT_MAP[item.kind].name}
                              </span>
                            </span>
                          </button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 shrink-0 rounded-full text-primary hover:bg-primary/10"
                            aria-label={`${item.label}ni tahrirlash`}
                            onClick={() => startEditEquipment(item)}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 shrink-0 rounded-full text-destructive hover:bg-destructive/10"
                            aria-label={`${item.label}ni o‘chirish`}
                            onClick={() => {
                              onChange({
                                ...admin,
                                equipment: admin.equipment.filter((x) => x.id !== item.id),
                              });
                              if (isSel) onSelectTarget(null);
                              if (editingEquipmentId === item.id) resetEquipmentForm();
                              toast("Jihoz o‘chirildi");
                            }}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {/* Built-in originally placed store fixtures */}
              <div className="space-y-2 rounded-2xl border border-border bg-secondary/25 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBuiltinsFixtures((v) => !v)}
                    className="text-left text-[11px] font-semibold text-foreground hover:text-primary"
                  >
                    {showBuiltinsFixtures ? "▾" : "▸"} Asosiy jihozlar (avval o‘rnatilgan)
                  </button>
                  {Object.keys(admin.builtinFixtureOverrides ?? {}).length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange({ ...admin, builtinFixtureOverrides: {} });
                        resetBuiltinForm();
                        toast.success("Barcha asosiy jihozlar asl holatiga qaytdi");
                      }}
                      className="text-[10px] font-semibold text-primary hover:underline"
                    >
                      Hammasini tiklash
                    </button>
                  )}
                </div>

                {editingBuiltinId && (
                  <div className="space-y-2 rounded-xl border border-primary/50 bg-card p-2.5">
                    <p className="text-[11px] font-semibold text-primary">
                      Asosiy jihozni tahrirlash
                    </p>
                    <Input
                      value={bfLabel}
                      onChange={(e) => setBfLabel(e.target.value)}
                      placeholder="Jihoz nomi"
                      className="h-8 rounded-lg bg-secondary/40 text-xs"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-semibold text-muted-foreground">Rang:</span>
                      {COLOR_SWATCHES.map((swatch) => (
                        <button
                          key={swatch}
                          type="button"
                          aria-label={swatch}
                          onClick={() => setBfColor(swatch)}
                          style={{ backgroundColor: swatch }}
                          className={`size-5 rounded-full border-2 ${
                            bfColor === swatch ? "scale-110 border-foreground" : "border-card"
                          }`}
                        />
                      ))}
                      <input
                        type="color"
                        value={bfColor}
                        aria-label="Asosiy jihoz rangi"
                        onChange={(e) => setBfColor(e.target.value)}
                        className="size-5 cursor-pointer rounded-full border border-border bg-transparent"
                      />
                    </div>
                    <div className="flex gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-full px-3 text-[11px]"
                        onClick={resetBuiltinForm}
                      >
                        Bekor
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 flex-1 rounded-full bg-tomato text-[11px] text-tomato-foreground hover:bg-tomato/90"
                        onClick={handleSaveBuiltinEdit}
                      >
                        <Pencil className="size-3" /> Saqlash
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="h-8 rounded-full px-2.5 text-[11px]"
                        title="Asl holatiga qaytarish"
                        onClick={() => handleResetBuiltinFixture(editingBuiltinId)}
                      >
                        <RotateCcw className="size-3" />
                      </Button>
                    </div>
                  </div>
                )}

                {showBuiltinsFixtures && (
                  <ul className="max-h-56 space-y-1 overflow-y-auto pr-0.5">
                    {BUILTIN_FIXTURES.map((meta) => {
                      const f = resolveBuiltinFixture(meta.id, admin.builtinFixtureOverrides);
                      const isSel = selected?.kind === "builtin" && selected.id === meta.id;
                      const isModified = Boolean(admin.builtinFixtureOverrides?.[meta.id]);
                      return (
                        <li
                          key={meta.id}
                          className={`flex items-center gap-1 rounded-xl border px-2 py-1.5 transition-colors ${
                            isSel
                              ? "border-primary bg-primary/10"
                              : f.hidden
                                ? "border-dashed border-border bg-card/50 opacity-65"
                                : "border-border bg-card"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (f.hidden) return;
                              onToolChange({ kind: "select" });
                              onSelectTarget({ kind: "builtin", id: meta.id });
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <span
                              className="size-3.5 shrink-0 rounded-full border border-border"
                              style={{ backgroundColor: f.color }}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[11px] font-semibold">
                                {f.label}
                              </span>
                              <span className="block truncate text-[9px] text-muted-foreground">
                                {f.hidden
                                  ? "Olib tashlangan"
                                  : isModified
                                    ? "O‘zgartirilgan"
                                    : "Asl joyida"}
                              </span>
                            </span>
                          </button>
                          {!f.hidden && (
                            <>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-6 shrink-0 rounded-full text-primary hover:bg-primary/10"
                                aria-label={`${f.label}ni tahrirlash`}
                                onClick={() => startEditBuiltin(meta.id)}
                              >
                                <Pencil className="size-3" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-6 shrink-0 rounded-full text-foreground/75 hover:bg-accent"
                                aria-label={`${f.label}ni surish`}
                                onClick={() => {
                                  onSelectTarget({ kind: "builtin", id: meta.id });
                                  onToolChange({
                                    kind: "move",
                                    target: { kind: "builtin", id: meta.id },
                                    rot: f.rot,
                                  });
                                }}
                              >
                                <Move className="size-3" />
                              </Button>
                            </>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            className={`size-6 shrink-0 rounded-full ${
                              f.hidden
                                ? "text-primary hover:bg-primary/10"
                                : "text-destructive hover:bg-destructive/10"
                            }`}
                            aria-label={
                              f.hidden ? `${f.label}ni tiklash` : `${f.label}ni olib tashlash`
                            }
                            onClick={() => handleToggleBuiltinHidden(meta.id)}
                          >
                            {f.hidden ? (
                              <RotateCcw className="size-3" />
                            ) : (
                              <Trash2 className="size-3" />
                            )}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </TabsContent>

            {/* BEZAK VA AKSIYA BANNERLARI */}
            <TabsContent value="decor" className="mt-0 space-y-3">
              <div className="space-y-2.5 rounded-2xl border border-border bg-secondary/35 p-3">
                {/* Live compact banner preview */}
                <div
                  className="relative flex min-h-16 flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-[#e9c98a] px-3 py-2 text-center shadow-sm"
                  style={{
                    background: resolvedBannerImage
                      ? undefined
                      : `linear-gradient(135deg, ${bColor} 0%, #182420 100%)`,
                  }}
                >
                  {resolvedBannerImage && (
                    <>
                      <img
                        src={resolvedBannerImage}
                        alt="Banner ko‘rinishi"
                        className="absolute inset-0 size-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/45 to-black/30" />
                    </>
                  )}
                  <div className="relative flex w-full items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 text-left">
                      <p className="truncate font-display text-sm font-bold leading-tight text-[#fbf5e8]">
                        {bTitle.trim() || "Aksiya matni"}
                      </p>
                      {bSubtitle.trim() && (
                        <p className="truncate text-[10px] font-medium text-[#e9c98a]">
                          {bSubtitle.trim()}
                        </p>
                      )}
                    </div>
                    {bBadge.trim() && (
                      <span className="shrink-0 rounded-full bg-[#e9c98a] px-2 py-1 text-[11px] font-bold text-[#1b2622]">
                        {bBadge.trim().slice(0, 8)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Quick promo presets */}
                <div className="grid grid-cols-4 gap-1">
                  {BANNER_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setBTitle(preset.title);
                        setBSubtitle(preset.subtitle);
                        setBBadge(preset.badge);
                        setBColor(preset.color);
                        syncBannerTool({
                          title: preset.title,
                          subtitle: preset.subtitle,
                          badge: preset.badge,
                          color: preset.color,
                        });
                      }}
                      className={`truncate rounded-lg border px-1.5 py-1.5 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                        bTitle === preset.title && bBadge === preset.badge
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card hover:bg-accent"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <Input
                    value={bTitle}
                    maxLength={32}
                    placeholder="Sarlavha (masalan: KATTA AKSIYA)"
                    className="h-8 select-text rounded-lg bg-card text-xs"
                    onChange={(e) => {
                      setBTitle(e.target.value);
                      syncBannerTool({ title: e.target.value.trim() });
                    }}
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <Input
                      value={bSubtitle}
                      maxLength={40}
                      placeholder="Qisqa izoh"
                      className="col-span-2 h-8 select-text rounded-lg bg-card text-xs"
                      onChange={(e) => {
                        setBSubtitle(e.target.value);
                        syncBannerTool({ subtitle: e.target.value.trim() });
                      }}
                    />
                    <Input
                      value={bBadge}
                      maxLength={10}
                      placeholder="-30%"
                      className="h-8 select-text rounded-lg bg-card text-center text-xs font-semibold tabular-nums"
                      onChange={(e) => {
                        setBBadge(e.target.value);
                        syncBannerTool({ badge: e.target.value.trim() });
                      }}
                    />
                  </div>
                </div>

                {/* Banner photo & color */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => bannerFileRef.current?.click()}
                    className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-[11px] font-semibold hover:bg-accent"
                  >
                    <ImagePlus className="size-3.5" />
                    Rasm
                  </button>
                  <input
                    ref={bannerFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleBannerFileChange}
                  />
                  <Input
                    value={bImageUrl}
                    placeholder="yoki https://..."
                    className="h-8 min-w-0 flex-1 select-text rounded-lg bg-card text-xs"
                    onChange={(e) => {
                      const val = e.target.value;
                      setBImageUrl(val);
                      if (val.trim()) setBImageData(null);
                      syncBannerTool({
                        imageUrl: isSafeImageUrl(val) ? val.trim() : null,
                      });
                    }}
                  />
                </div>

                {resolvedBannerImage && (
                  <button
                    type="button"
                    onClick={() => {
                      setBImageData(null);
                      setBImageUrl("");
                      syncBannerTool({ imageUrl: null });
                    }}
                    className="text-[11px] font-medium text-destructive hover:underline"
                  >
                    Banner rasmini olib tashlash
                  </button>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={swatch}
                      onClick={() => {
                        setBColor(swatch);
                        syncBannerTool({ color: swatch });
                      }}
                      style={{ backgroundColor: swatch }}
                      className={`size-5 rounded-full border-2 ${
                        bColor === swatch ? "scale-110 border-foreground" : "border-card"
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={bColor}
                    aria-label="Banner rangi"
                    onChange={(e) => {
                      setBColor(e.target.value);
                      syncBannerTool({ color: e.target.value });
                    }}
                    className="size-5 cursor-pointer rounded-full border border-border bg-transparent"
                  />
                </div>

                {bError && <p className="text-[11px] font-semibold text-destructive">{bError}</p>}

                {editingBannerId ? (
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 rounded-full px-3 text-xs"
                      onClick={resetBannerForm}
                    >
                      Bekor
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 flex-1 rounded-full bg-tomato text-xs text-tomato-foreground hover:bg-tomato/90"
                      onClick={handleSaveBannerEdit}
                    >
                      <Pencil className="size-3.5" /> Bannerni yangilash
                    </Button>
                  </div>
                ) : (
                  /* Banner placement kinds */
                  <div className="grid grid-cols-2 gap-1.5">
                    {BANNER_CATALOG.map((meta) => {
                      const active = tool.kind === "place_banner" && tool.bannerKind === meta.kind;
                      const isWide = meta.kind === "garland";
                      return (
                        <button
                          key={meta.kind}
                          type="button"
                          onClick={() => startPlaceBanner(meta.kind)}
                          className={`flex flex-col items-start rounded-xl border px-2.5 py-2 text-left transition-colors ${
                            isWide ? "col-span-2" : ""
                          } ${
                            active
                              ? "border-primary bg-primary text-primary-foreground shadow-sm"
                              : "border-border bg-card hover:bg-accent"
                          }`}
                        >
                          <span className="flex w-full items-center gap-1.5 text-[11px] font-semibold">
                            {meta.kind === "garland" ? (
                              <Flag className="size-3.5 shrink-0" />
                            ) : (
                              <Megaphone className="size-3.5 shrink-0" />
                            )}
                            <span className="truncate">{meta.name}</span>
                          </span>
                          <span
                            className={`text-[10px] ${
                              active ? "text-primary-foreground/80" : "text-muted-foreground"
                            }`}
                          >
                            {meta.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Quick store decorations */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-muted-foreground">Tezkor bezaklar</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["balloons", "chalkboard", "flower_box"] as EquipmentKind[]).map((kind) => {
                    const meta = EQUIPMENT_MAP[kind];
                    const Icon = EQUIPMENT_ICONS[kind];
                    const active = tool.kind === "place_equipment" && tool.eqKind === kind;
                    return (
                      <button
                        key={kind}
                        type="button"
                        onClick={() =>
                          onToolChange(
                            active
                              ? { kind: "select" }
                              : {
                                  kind: "place_equipment",
                                  eqKind: kind,
                                  label: meta.name,
                                  color: meta.defaultColor,
                                  rot: 0,
                                },
                          )
                        }
                        className={`flex flex-col items-center gap-1 rounded-xl border px-1.5 py-2 text-[10px] font-semibold transition-colors ${
                          active
                            ? "border-primary bg-primary text-primary-foreground shadow-sm"
                            : "border-border bg-card hover:bg-accent"
                        }`}
                      >
                        <Icon className="size-4" />
                        <span className="w-full truncate text-center">
                          {kind === "balloons"
                            ? "Sharlar"
                            : kind === "chalkboard"
                              ? "Doska"
                              : "Gul quti"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Placed banners list */}
              {admin.banners.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Qo‘yilgan bannerlar ({admin.banners.length})
                  </p>
                  <ul className="space-y-1.5">
                    {admin.banners.map((b) => {
                      const isSel = selected?.kind === "banner" && selected.id === b.id;
                      return (
                        <li
                          key={b.id}
                          className={`flex items-center gap-2 rounded-xl border p-2 transition-colors ${
                            isSel ? "border-primary bg-primary/10" : "border-border bg-card"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onToolChange({ kind: "select" });
                              onSelectTarget({ kind: "banner", id: b.id });
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <span
                              className="grid size-8 shrink-0 place-items-center rounded-lg text-white"
                              style={{ backgroundColor: b.color }}
                            >
                              {b.kind === "garland" ? (
                                <Flag className="size-4" />
                              ) : (
                                <Megaphone className="size-4" />
                              )}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold">
                                {b.title || BANNER_MAP[b.kind].name}
                              </span>
                              <span className="block truncate text-[10px] text-muted-foreground">
                                {BANNER_MAP[b.kind].name}
                                {b.badge ? ` · ${b.badge}` : ""}
                              </span>
                            </span>
                          </button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 shrink-0 rounded-full text-primary hover:bg-primary/10"
                            aria-label="Bannerni tahrirlash"
                            onClick={() => startEditBanner(b)}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 shrink-0 rounded-full text-destructive hover:bg-destructive/10"
                            aria-label="Bannerni o‘chirish"
                            onClick={() => {
                              onChange({
                                ...admin,
                                banners: admin.banners.filter((x) => x.id !== b.id),
                              });
                              if (isSel) onSelectTarget(null);
                              if (editingBannerId === b.id) resetBannerForm();
                            }}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {/* Editable built-in store wall signs */}
              <div className="space-y-1.5 rounded-2xl border border-border bg-secondary/30 p-2.5">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowWallSigns((v) => !v)}
                    className="text-left text-xs font-semibold text-primary hover:underline"
                  >
                    {showWallSigns
                      ? "Devordagi yozuvlarni yashirish"
                      : "Devordagi yozuvlarni o‘zgartirish"}
                  </button>
                  {showWallSigns && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange({ ...admin, wallSigns: DEFAULT_WALL_SIGNS });
                        toast("Devordagi yozuvlar tiklandi");
                      }}
                      className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground hover:text-foreground"
                    >
                      <RotateCcw className="size-3" /> Tiklash
                    </button>
                  )}
                </div>
                {showWallSigns && (
                  <ul className="space-y-2 pt-1">
                    {WALL_SIGN_LABELS.map((meta) => {
                      const cfg = admin.wallSigns[meta.id];
                      return (
                        <li
                          key={meta.id}
                          className="space-y-1.5 rounded-xl border border-border bg-card p-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-semibold text-muted-foreground">
                              {meta.label}
                            </span>
                            <input
                              type="color"
                              value={cfg.color}
                              aria-label={`${meta.label} rangi`}
                              onChange={(e) =>
                                handleWallSignChange(meta.id, { color: e.target.value })
                              }
                              className="size-5 cursor-pointer rounded border border-border bg-transparent"
                            />
                          </div>
                          <Input
                            value={cfg.title}
                            maxLength={28}
                            placeholder="Yozuv matni"
                            className="h-7 select-text rounded-lg bg-secondary/40 text-xs"
                            onChange={(e) =>
                              handleWallSignChange(meta.id, { title: e.target.value })
                            }
                          />
                          {meta.hasSubtitle && (
                            <Input
                              value={cfg.subtitle}
                              maxLength={40}
                              placeholder="Pastki izoh"
                              className="h-7 select-text rounded-lg bg-secondary/40 text-[11px]"
                              onChange={(e) =>
                                handleWallSignChange(meta.id, { subtitle: e.target.value })
                              }
                            />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </TabsContent>

            {/* XODIMLAR */}
            <TabsContent value="staff" className="mt-0 space-y-3">
              <form
                onSubmit={handleSaveStaff}
                className="space-y-2.5 rounded-2xl border border-border bg-secondary/35 p-3"
              >
                <div className="grid grid-cols-2 gap-1.5">
                  <Input
                    value={stName}
                    maxLength={24}
                    placeholder="Xodim ismi (masalan: Aziz)"
                    className="h-8 select-text rounded-lg bg-card text-xs"
                    onChange={(e) => setStName(e.target.value)}
                  />
                  <select
                    value={stRole}
                    aria-label="Lavozimi"
                    onChange={(e) => setStRole(e.target.value as StaffRole)}
                    className="h-8 rounded-lg border border-border bg-card px-2 text-xs font-medium"
                  >
                    {STAFF_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <label className="flex items-center gap-1.5">
                    <span className="text-muted-foreground">Ko‘ylak</span>
                    <input
                      type="color"
                      value={stShirt}
                      onChange={(e) => setStShirt(e.target.value)}
                      className="size-5 cursor-pointer rounded border border-border bg-transparent"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span className="text-muted-foreground">Fartuk</span>
                    <input
                      type="color"
                      value={stApron}
                      onChange={(e) => setStApron(e.target.value)}
                      className="size-5 cursor-pointer rounded border border-border bg-transparent"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span className="text-muted-foreground">Soch</span>
                    <input
                      type="color"
                      value={stHair}
                      onChange={(e) => setStHair(e.target.value)}
                      className="size-5 cursor-pointer rounded border border-border bg-transparent"
                    />
                  </label>
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-lg bg-card px-2.5 py-1.5 text-[11px]">
                  <span>Uzun sochli ko‘rinish</span>
                  <input
                    type="checkbox"
                    checked={stLongHair}
                    onChange={(e) => setStLongHair(e.target.checked)}
                    className="size-3.5 accent-primary"
                  />
                </label>

                {stError && <p className="text-[11px] font-semibold text-destructive">{stError}</p>}

                <div className="flex gap-1.5">
                  {editingStaffId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 rounded-full px-3 text-xs"
                      onClick={resetStaffForm}
                    >
                      Bekor
                    </Button>
                  )}
                  <Button type="submit" size="sm" className="h-9 flex-1 rounded-full text-xs">
                    <Users className="size-3.5" />
                    {editingStaffId ? "Saqlash" : "Xodim qo‘shish"}
                  </Button>
                </div>
              </form>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-muted-foreground">
                  Qo‘shilgan xodimlar ({admin.staffMembers.length})
                </p>
                {admin.staffMembers.length === 0 ? (
                  <p className="rounded-xl bg-secondary/40 px-3 py-2 text-[11px] text-muted-foreground">
                    Yangi xodim qo‘shsangiz, u darhol do‘konga kirib, javonlarda mahsulot ushlab
                    ishlaydi va hamkasblari bilan maslahatlashadi.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {admin.staffMembers.map((m) => (
                      <li
                        key={m.id}
                        className="flex items-center gap-2 rounded-xl border border-border bg-card p-2"
                      >
                        <span
                          className="grid size-8 shrink-0 place-items-center rounded-full border-2 text-[11px] font-bold text-white"
                          style={{ backgroundColor: m.apron, borderColor: m.shirt }}
                        >
                          {m.name.slice(0, 1).toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold">{m.name}</p>
                          <p className="text-[10px] text-muted-foreground">{m.role}</p>
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-7 shrink-0 rounded-full text-primary hover:bg-primary/10"
                          aria-label={`${m.name}ni tahrirlash`}
                          onClick={() => {
                            setEditingStaffId(m.id);
                            setStName(m.name);
                            setStRole(m.role);
                            setStShirt(m.shirt);
                            setStApron(m.apron);
                            setStHair(m.hair);
                            setStLongHair(m.longHair);
                            setStError("");
                          }}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-7 shrink-0 rounded-full text-destructive hover:bg-destructive/10"
                          aria-label={`${m.name}ni o‘chirish`}
                          onClick={() => {
                            onChange({
                              ...admin,
                              staffMembers: admin.staffMembers.filter((x) => x.id !== m.id),
                            });
                            if (editingStaffId === m.id) resetStaffForm();
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="pt-1 text-[10px] text-muted-foreground">
                  Asosiy jamoa: Jasur (Sotuvchi), Dilnoza (Sotuvchi), Malika (Kassir)
                </p>
              </div>
            </TabsContent>

            {/* DO‘KON O‘LCHAMI */}
            <TabsContent value="store" className="mt-0 space-y-3">
              <div className="space-y-3 rounded-2xl border border-border bg-secondary/35 p-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold">Hozirgi o‘lcham</span>
                  <span className="font-display text-lg font-bold text-primary tabular-nums">
                    {admin.roomSize.halfW * 2} × {admin.roomSize.halfD * 2} m
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Maydon: {admin.roomSize.halfW * 2 * admin.roomSize.halfD * 2} m² · Devorlar, pol,
                  oynalar va chiroqlar avtomatik moslashadi.
                </p>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-2.5 py-2">
                    <span className="text-xs font-medium">Kenglik</span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-7 rounded-lg"
                        disabled={admin.roomSize.halfW <= MIN_STORE_SIZE.halfW}
                        aria-label="Kenglikni kamaytirish"
                        onClick={() =>
                          handleResizeStore({
                            ...admin.roomSize,
                            halfW: admin.roomSize.halfW - 1,
                          })
                        }
                      >
                        <Minus className="size-3.5" />
                      </Button>
                      <span className="w-11 text-center text-xs font-bold tabular-nums">
                        {admin.roomSize.halfW * 2} m
                      </span>
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-7 rounded-lg"
                        disabled={admin.roomSize.halfW >= MAX_STORE_SIZE.halfW}
                        aria-label="Kenglikni oshirish"
                        onClick={() =>
                          handleResizeStore({
                            ...admin.roomSize,
                            halfW: admin.roomSize.halfW + 1,
                          })
                        }
                      >
                        <Plus className="size-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-2.5 py-2">
                    <span className="text-xs font-medium">Uzunlik</span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-7 rounded-lg"
                        disabled={admin.roomSize.halfD <= MIN_STORE_SIZE.halfD}
                        aria-label="Uzunlikni kamaytirish"
                        onClick={() =>
                          handleResizeStore({
                            ...admin.roomSize,
                            halfD: admin.roomSize.halfD - 1,
                          })
                        }
                      >
                        <Minus className="size-3.5" />
                      </Button>
                      <span className="w-11 text-center text-xs font-bold tabular-nums">
                        {admin.roomSize.halfD * 2} m
                      </span>
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-7 rounded-lg"
                        disabled={admin.roomSize.halfD >= MAX_STORE_SIZE.halfD}
                        aria-label="Uzunlikni oshirish"
                        onClick={() =>
                          handleResizeStore({
                            ...admin.roomSize,
                            halfD: admin.roomSize.halfD + 1,
                          })
                        }
                      >
                        <Plus className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Tayyor o‘lchamlar
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {STORE_SIZE_PRESETS.map((preset) => {
                      const active =
                        admin.roomSize.halfW === preset.size.halfW &&
                        admin.roomSize.halfD === preset.size.halfD;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handleResizeStore(preset.size)}
                          className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                            active
                              ? "border-primary bg-primary text-primary-foreground shadow-sm"
                              : "border-border bg-card hover:bg-accent"
                          }`}
                        >
                          <span className="block text-xs font-semibold">{preset.label}</span>
                          <span
                            className={`block text-[10px] tabular-nums ${
                              active ? "text-primary-foreground/80" : "text-muted-foreground"
                            }`}
                          >
                            {preset.size.halfW * 2} × {preset.size.halfD * 2} m
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Radio promo sets manager */}
              <div className="space-y-2 rounded-2xl border border-border bg-secondary/35 p-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold">
                    <Radio className="size-3.5 text-primary" /> Radio setlari ({admin.sets.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => onChange({ ...admin, sets: DEFAULT_STORE_SETS })}
                    className="text-[10px] font-medium text-muted-foreground hover:text-foreground"
                  >
                    Tiklash
                  </button>
                </div>
                <form onSubmit={handleAddSet} className="space-y-1.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    <Input
                      value={setName}
                      maxLength={28}
                      placeholder="Set nomi"
                      className="col-span-2 h-8 select-text rounded-lg bg-card text-xs"
                      onChange={(e) => setSetName(e.target.value)}
                    />
                    <Input
                      type="number"
                      min={1000}
                      step={1000}
                      value={setPrice}
                      placeholder="Narx"
                      className="h-8 select-text rounded-lg bg-card text-xs tabular-nums"
                      onChange={(e) => setSetPrice(e.target.value)}
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <Input
                      value={setItems}
                      maxLength={70}
                      placeholder="Tarkibi (masalan: Non, sut, shokolad)"
                      className="h-8 flex-1 select-text rounded-lg bg-card text-xs"
                      onChange={(e) => setSetItems(e.target.value)}
                    />
                    <Button type="submit" size="sm" className="h-8 rounded-lg px-3 text-xs">
                      <Plus className="size-3.5" />
                    </Button>
                  </div>
                </form>
                <ul className="space-y-1">
                  {admin.sets.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-start justify-between gap-2 rounded-lg border border-border bg-card px-2 py-1.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">
                          {s.name} ·{" "}
                          <span className="text-tomato tabular-nums">{formatSum(s.price)}</span>
                        </p>
                        <p className="truncate text-[10px] text-muted-foreground">{s.items}</p>
                      </div>
                      <button
                        type="button"
                        aria-label={`${s.name}ni o‘chirish`}
                        onClick={() =>
                          onChange({ ...admin, sets: admin.sets.filter((x) => x.id !== s.id) })
                        }
                        className="mt-0.5 text-destructive hover:opacity-80"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </TabsContent>
          </div>
        </Tabs>

        <footer className="flex items-center justify-between gap-2 border-t border-border bg-secondary/40 px-3 py-2">
          {confirmClear ? (
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="destructive"
                className="h-7 rounded-full px-2.5 text-[11px]"
                onClick={() => {
                  onChange(EMPTY_ADMIN_STATE);
                  onSelectTarget(null);
                  onToolChange({ kind: "select" });
                  setConfirmClear(false);
                  toast("Qo‘shimchalar tozalandi");
                }}
              >
                Ha
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 rounded-full px-2 text-[11px]"
                onClick={() => setConfirmClear(false)}
              >
                Yo‘q
              </Button>
            </div>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              className="h-8 rounded-full px-2.5 text-[11px] text-muted-foreground hover:text-destructive"
              disabled={!hasAnyData}
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 className="size-3.5" /> Tozalash
            </Button>
          )}
          <Button size="sm" className="h-8 rounded-full px-4 text-xs" onClick={onClose}>
            Tayyor
          </Button>
        </footer>
      </aside>
    </>
  );
}
