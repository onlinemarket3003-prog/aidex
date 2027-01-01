import { useServerFn } from "@tanstack/react-start";
import { CircleHelp, Mic, Plus, ReceiptText, ShoppingBasket } from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { speakSeller, speakTotal } from "@/lib/voice.functions";

import {
  addToStoreCart,
  clampStorePosition,
  getAllColliders,
  getProductInfo,
  isBuiltinProductId,
  loadAdminState,
  makeId,
  normalizeShelfLevels,
  removeOneFromStoreCart,
  resolveBuiltinFixture,
  roomBoxForSize,
  saveAdminState,
  shelfOverrideKey,
  storeCartCount,
  storeCartTotal,
  type AdminState,
  type CustomShelf,
  type EditorTool,
  type LooseProduct,
  type SelectedTarget,
  type StoreBanner,
  type StoreCartLine,
  type StoreEquipment,
} from "./sim/admin";
import type { CartLine } from "./sim/cart";
import { PRODUCTS, formatSum } from "./sim/catalog";
import type { Goal, Input, PlayerPose } from "./scene/Player";
import { createCheckout, CUSTOMER_SPOT, type Checkout } from "./sim/checkout";
import { isShowcaseProductId, START } from "./sim/layout";
import { parseCommand } from "./sim/order";
import { sorry, type SellerName, type SellerSpeech } from "./sim/phrases";
import { answerer, createStaff, giveOrder, isBusy, tell, type Delivery } from "./sim/staff";
import {
  restoreProductSlot,
  restoreSlotsForCart,
  takeProductSlot,
  takenKeySet,
  takenLooseIdSet,
  type PickedSlot,
} from "./sim/stock";
import { AdminPanel } from "./ui/AdminPanel";
import { BrandMark } from "./ui/BrandMark";
import { CartSheet } from "./ui/CartSheet";
import { Joystick } from "./ui/Joystick";
import { OrderPanel } from "./ui/OrderPanel";
import { Receipt } from "./ui/Receipt";
import { UZBEK_RADIO_STATIONS } from "./sim/radio";
import { radioEngine } from "./ui/radioAudio";
import { beep, say, stopSpeech, unlockSound } from "./ui/sound";
import { StoreRadio } from "./ui/StoreRadio";

const Scene = lazy(() => import("./scene/Scene"));

const DESKTOP_HELP: [string, string][] = [
  ["W A S D", "yurish (Shift: tezroq)"],
  ["Sichqoncha", "surib atrofga qarash"],
  ["E yoki bosish", "savatga qo‘shish"],
  ["V", "sotuvchiga ovozli buyurtma"],
  ["C", "savat va kassa"],
  ["Ctrl + Alt", "admin panel"],
];

const TOUCH_HELP: [string, string][] = [
  ["Joystik", "yurish"],
  ["Barmoq", "surib atrofga qarash"],
  ["Mahsulotga bosish", "savatga qo‘shish"],
  ["Mikrofon", "sotuvchiga aytish"],
];

export default function Game() {
  const input = useRef<Input>({ keys: new Set(), stick: { x: 0, y: 0 } });
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [fontsReady, setFontsReady] = useState(false);
  const [ready, setReady] = useState(false);
  const [welcome, setWelcome] = useState(true);
  const [enteredCount, setEnteredCount] = useState(0);
  const [cartOpen, setCartOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [admin, setAdmin] = useState<AdminState>(loadAdminState);
  const [editorTool, setEditorTool] = useState<EditorTool>({ kind: "select" });
  const [selectedTarget, setSelectedTarget] = useState<SelectedTarget>(null);
  const [cart, setCart] = useState<StoreCartLine[]>([]);
  const [pickedSlots, setPickedSlots] = useState<PickedSlot[]>([]);
  const pickedSlotsRef = useRef<PickedSlot[]>([]);
  const [focused, setFocused] = useState<string | null>(null);

  const commitPickedSlots = useCallback((next: PickedSlot[]) => {
    pickedSlotsRef.current = next;
    setPickedSlots(next);
  }, []);

  const takenKeys = useMemo(() => takenKeySet(pickedSlots), [pickedSlots]);
  const takenLooseIds = useMemo(() => takenLooseIdSet(pickedSlots), [pickedSlots]);

  const colliders = useMemo(() => getAllColliders(admin), [admin]);

  const updateAdmin = useCallback((next: AdminState) => {
    setAdmin(next);
    const saved = saveAdminState(next);
    if (!saved) {
      toast.error("Saqlash xotirasi to‘ldi. Kichikroq rasm yuklab ko‘ring.");
    }
    const customIds = new Set(next.products.map((p) => p.id));
    setCart((current) =>
      current.filter(
        (line) =>
          isBuiltinProductId(line.id) || isShowcaseProductId(line.id) || customIds.has(line.id),
      ),
    );
  }, []);

  const closeAdmin = useCallback(() => {
    setAdminOpen(false);
    setEditorTool({ kind: "select" });
    setSelectedTarget(null);
  }, []);

  const handlePlaceShelf = useCallback(
    (pos: { x: number; z: number; rot: number }) => {
      if (editorTool.kind !== "place_shelf") return;
      const shelf: CustomShelf = {
        id: makeId("shelf"),
        label: editorTool.label,
        x: pos.x,
        z: pos.z,
        rot: pos.rot,
        levels: normalizeShelfLevels(editorTool.levels),
      };
      updateAdmin({ ...admin, shelves: [...admin.shelves, shelf] });
      setSelectedTarget({ kind: "shelf", id: shelf.id });
      setEditorTool({ kind: "select" });
      toast.success("Javon joylashtirildi");
    },
    [admin, editorTool, updateAdmin],
  );

  const handlePlaceEquipment = useCallback(
    (pos: { x: number; z: number; rot: number }) => {
      if (editorTool.kind !== "place_equipment") return;
      const item: StoreEquipment = {
        id: makeId("eq"),
        kind: editorTool.eqKind,
        label: editorTool.label,
        x: pos.x,
        z: pos.z,
        rot: pos.rot,
        color: editorTool.color,
      };
      updateAdmin({ ...admin, equipment: [...admin.equipment, item] });
      setSelectedTarget({ kind: "equipment", id: item.id });
      setEditorTool({ kind: "select" });
      toast.success(`${item.label} joylashtirildi`);
    },
    [admin, editorTool, updateAdmin],
  );

  const handlePlaceBanner = useCallback(
    (pos: { x: number; y: number; z: number; rot: number }) => {
      if (editorTool.kind !== "place_banner") return;
      const banner: StoreBanner = {
        id: makeId("bnr"),
        kind: editorTool.bannerKind,
        title: editorTool.title,
        subtitle: editorTool.subtitle,
        badge: editorTool.badge,
        color: editorTool.color,
        imageUrl: editorTool.imageUrl,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        rot: pos.rot,
      };
      updateAdmin({ ...admin, banners: [...admin.banners, banner] });
      setSelectedTarget({ kind: "banner", id: banner.id });
      setEditorTool({ kind: "select" });
      toast.success("Banner joylashtirildi");
    },
    [admin, editorTool, updateAdmin],
  );

  const handlePlaceLooseProduct = useCallback(
    (pos: { x: number; y: number; z: number; rot: number }) => {
      if (editorTool.kind !== "place_product_free") return;
      const item: LooseProduct = {
        id: makeId("lp"),
        productId: editorTool.productId,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        rot: pos.rot,
      };
      updateAdmin({ ...admin, looseProducts: [...admin.looseProducts, item] });
      const info = getProductInfo(editorTool.productId, admin.products);
      toast.success(`${info?.name ?? "Mahsulot"} qo‘yildi`, { id: "placed-loose", duration: 1200 });
    },
    [admin, editorTool, updateAdmin],
  );

  const handleFillShelfLevel = useCallback(
    (hit: {
      shelfKind: "builtin" | "custom";
      shelfIndex?: number;
      shelfId?: string;
      level: number;
    }) => {
      if (editorTool.kind !== "place_product_shelf") return;
      const productId = editorTool.productId;
      if (hit.shelfKind === "builtin" && hit.shelfIndex !== undefined) {
        const key = shelfOverrideKey(hit.shelfIndex, hit.level);
        updateAdmin({
          ...admin,
          shelfOverrides: { ...admin.shelfOverrides, [key]: productId },
        });
      } else if (hit.shelfKind === "custom" && hit.shelfId) {
        updateAdmin({
          ...admin,
          shelves: admin.shelves.map((s) => {
            if (s.id !== hit.shelfId) return s;
            const levels = normalizeShelfLevels(s.levels);
            levels[hit.level] = productId;
            return { ...s, levels };
          }),
        });
      }
      const info = getProductInfo(productId, admin.products);
      toast.success(`${info?.name ?? "Mahsulot"} javonga terildi`, {
        id: "filled-shelf",
        duration: 1400,
      });
    },
    [admin, editorTool, updateAdmin],
  );

  const handleCommitMove = useCallback(
    (pos: { x: number; y: number; z: number; rot: number }) => {
      if (editorTool.kind !== "move") return;
      const { target } = editorTool;
      if (target.kind === "shelf") {
        updateAdmin({
          ...admin,
          shelves: admin.shelves.map((s) =>
            s.id === target.id ? { ...s, x: pos.x, z: pos.z, rot: pos.rot } : s,
          ),
        });
      } else if (target.kind === "equipment") {
        updateAdmin({
          ...admin,
          equipment: admin.equipment.map((e) =>
            e.id === target.id ? { ...e, x: pos.x, z: pos.z, rot: pos.rot } : e,
          ),
        });
      } else if (target.kind === "banner") {
        updateAdmin({
          ...admin,
          banners: admin.banners.map((b) =>
            b.id === target.id ? { ...b, x: pos.x, y: pos.y, z: pos.z, rot: pos.rot } : b,
          ),
        });
      } else if (target.kind === "builtin") {
        const prev = admin.builtinFixtureOverrides?.[target.id] ?? {};
        updateAdmin({
          ...admin,
          builtinFixtureOverrides: {
            ...admin.builtinFixtureOverrides,
            [target.id]: { ...prev, x: pos.x, z: pos.z, rot: pos.rot },
          },
        });
      } else {
        updateAdmin({
          ...admin,
          looseProducts: admin.looseProducts.map((lp) =>
            lp.id === target.id ? { ...lp, x: pos.x, y: pos.y, z: pos.z, rot: pos.rot } : lp,
          ),
        });
      }
      setSelectedTarget(target);
      setEditorTool({ kind: "select" });
      toast.success("Joyi o‘zgartirildi");
    },
    [admin, editorTool, updateAdmin],
  );

  const handleStartMove = useCallback(() => {
    if (!selectedTarget) return;
    let rot = 0;
    if (selectedTarget.kind === "shelf") {
      rot = admin.shelves.find((s) => s.id === selectedTarget.id)?.rot ?? 0;
    } else if (selectedTarget.kind === "equipment") {
      rot = admin.equipment.find((e) => e.id === selectedTarget.id)?.rot ?? 0;
    } else if (selectedTarget.kind === "banner") {
      rot = admin.banners.find((b) => b.id === selectedTarget.id)?.rot ?? 0;
    } else if (selectedTarget.kind === "builtin") {
      rot = resolveBuiltinFixture(selectedTarget.id, admin.builtinFixtureOverrides).rot;
    } else {
      rot = admin.looseProducts.find((lp) => lp.id === selectedTarget.id)?.rot ?? 0;
    }
    setEditorTool({ kind: "move", target: selectedTarget, rot });
  }, [admin, selectedTarget]);

  const handleRotateSelected = useCallback(() => {
    const step = Math.PI / 2;
    if (
      editorTool.kind === "place_shelf" ||
      editorTool.kind === "place_equipment" ||
      editorTool.kind === "place_banner" ||
      editorTool.kind === "place_product_free" ||
      editorTool.kind === "move"
    ) {
      setEditorTool({ ...editorTool, rot: editorTool.rot + step });
      return;
    }
    if (!selectedTarget) return;
    if (selectedTarget.kind === "shelf") {
      updateAdmin({
        ...admin,
        shelves: admin.shelves.map((s) =>
          s.id === selectedTarget.id ? { ...s, rot: s.rot + step } : s,
        ),
      });
    } else if (selectedTarget.kind === "equipment") {
      updateAdmin({
        ...admin,
        equipment: admin.equipment.map((e) =>
          e.id === selectedTarget.id ? { ...e, rot: e.rot + step } : e,
        ),
      });
    } else if (selectedTarget.kind === "banner") {
      const target = admin.banners.find((b) => b.id === selectedTarget.id);
      if (!target || target.kind === "wall") return;
      updateAdmin({
        ...admin,
        banners: admin.banners.map((b) =>
          b.id === selectedTarget.id ? { ...b, rot: b.rot + step } : b,
        ),
      });
    } else if (selectedTarget.kind === "builtin") {
      const prev = admin.builtinFixtureOverrides?.[selectedTarget.id] ?? {};
      const current = resolveBuiltinFixture(selectedTarget.id, admin.builtinFixtureOverrides);
      updateAdmin({
        ...admin,
        builtinFixtureOverrides: {
          ...admin.builtinFixtureOverrides,
          [selectedTarget.id]: { ...prev, rot: current.rot + step },
        },
      });
    } else {
      updateAdmin({
        ...admin,
        looseProducts: admin.looseProducts.map((lp) =>
          lp.id === selectedTarget.id ? { ...lp, rot: lp.rot + step } : lp,
        ),
      });
    }
  }, [admin, editorTool, selectedTarget, updateAdmin]);

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedTarget) return;
    const roomBox = roomBoxForSize(admin.roomSize);
    if (selectedTarget.kind === "shelf") {
      const src = admin.shelves.find((s) => s.id === selectedTarget.id);
      if (!src) return;
      const pos = clampStorePosition(src.x + 0.5, src.z + 0.5, 0.8, roomBox);
      const copy: CustomShelf = {
        ...src,
        id: makeId("shelf"),
        x: pos.x,
        z: pos.z,
        levels: normalizeShelfLevels(src.levels),
      };
      updateAdmin({ ...admin, shelves: [...admin.shelves, copy] });
      setSelectedTarget({ kind: "shelf", id: copy.id });
    } else if (selectedTarget.kind === "equipment") {
      const src = admin.equipment.find((e) => e.id === selectedTarget.id);
      if (!src) return;
      const pos = clampStorePosition(src.x + 0.5, src.z + 0.5, 0.6, roomBox);
      const copy: StoreEquipment = { ...src, id: makeId("eq"), x: pos.x, z: pos.z };
      updateAdmin({ ...admin, equipment: [...admin.equipment, copy] });
      setSelectedTarget({ kind: "equipment", id: copy.id });
    } else if (selectedTarget.kind === "banner") {
      const src = admin.banners.find((b) => b.id === selectedTarget.id);
      if (!src) return;
      const pos =
        src.kind === "wall"
          ? {
              x:
                Math.abs(Math.sin(src.rot)) < 0.5
                  ? Math.min(roomBox.maxX - 1.5, src.x + 0.75)
                  : src.x,
              z:
                Math.abs(Math.sin(src.rot)) >= 0.5
                  ? Math.min(roomBox.maxZ - 1.5, src.z + 0.75)
                  : src.z,
            }
          : clampStorePosition(src.x + 0.6, src.z + 0.6, 0.8, roomBox);
      const copy: StoreBanner = { ...src, id: makeId("bnr"), x: pos.x, z: pos.z };
      updateAdmin({ ...admin, banners: [...admin.banners, copy] });
      setSelectedTarget({ kind: "banner", id: copy.id });
    } else if (selectedTarget.kind === "builtin") {
      toast("Asosiy jihozni nusxalab bo‘lmaydi, «Jihoz» bo‘limidan yangi jihoz qo‘shing");
      return;
    } else {
      const src = admin.looseProducts.find((lp) => lp.id === selectedTarget.id);
      if (!src) return;
      const pos = clampStorePosition(src.x + 0.35, src.z + 0.35, 0.25, roomBox);
      const copy: LooseProduct = { ...src, id: makeId("lp"), x: pos.x, z: pos.z };
      updateAdmin({ ...admin, looseProducts: [...admin.looseProducts, copy] });
      setSelectedTarget({ kind: "loose", id: copy.id });
    }
    toast.success("Nusxalandi");
  }, [admin, selectedTarget, updateAdmin]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedTarget) return;
    if (selectedTarget.kind === "shelf") {
      updateAdmin({ ...admin, shelves: admin.shelves.filter((s) => s.id !== selectedTarget.id) });
    } else if (selectedTarget.kind === "equipment") {
      updateAdmin({
        ...admin,
        equipment: admin.equipment.filter((e) => e.id !== selectedTarget.id),
      });
    } else if (selectedTarget.kind === "banner") {
      updateAdmin({
        ...admin,
        banners: admin.banners.filter((b) => b.id !== selectedTarget.id),
      });
    } else if (selectedTarget.kind === "builtin") {
      const prev = admin.builtinFixtureOverrides?.[selectedTarget.id] ?? {};
      updateAdmin({
        ...admin,
        builtinFixtureOverrides: {
          ...admin.builtinFixtureOverrides,
          [selectedTarget.id]: { ...prev, hidden: true },
        },
      });
      setSelectedTarget(null);
      if (editorTool.kind === "move") setEditorTool({ kind: "select" });
      toast("Asosiy jihoz olib tashlandi (Jihoz bo‘limidan tiklash mumkin)");
      return;
    } else {
      updateAdmin({
        ...admin,
        looseProducts: admin.looseProducts.filter((lp) => lp.id !== selectedTarget.id),
      });
    }
    setSelectedTarget(null);
    if (editorTool.kind === "move") setEditorTool({ kind: "select" });
    toast("O‘chirildi");
  }, [admin, editorTool.kind, selectedTarget, updateAdmin]);

  const speak = useServerFn(speakTotal);
  const sellerVoice = useServerFn(speakSeller);
  // Bir xil gap qayta so‘ralmaydi.
  const clips = useRef(new Map<string, Promise<string | null>>());
  const staff = useRef(createStaff());
  const pose = useRef<PlayerPose>({ ...START, yaw: 0, arrived: false });
  const checkout = useRef<Checkout | null>(null);
  const speech = useRef<Promise<string | null> | null>(null);
  const [ordering, setOrdering] = useState(false);
  const [paying, setPaying] = useState<Checkout["units"] | null>(null);
  const [scanned, setScanned] = useState(0);
  const [goal, setGoal] = useState<Goal>(null);
  const [voiceReady, setVoiceReady] = useState(false);

  // Peshlavha va yorliqlar shriftlar yuklangach chiziladi.
  useEffect(() => {
    let done = false;
    const finish = () => {
      if (!done) setFontsReady(true);
      done = true;
    };
    const timer = window.setTimeout(finish, 2000);
    Promise.all([
      document.fonts.load('700 100px "Bricolage Grotesque"'),
      document.fonts.load('500 40px "Bricolage Grotesque"'),
    ]).then(finish, finish);
    return () => window.clearTimeout(timer);
  }, []);

  const openCart = useCallback(() => {
    input.current.keys.clear();
    if (document.pointerLockElement) document.exitPointerLock();
    setCartOpen(true);
  }, []);

  const openOrder = useCallback(() => {
    input.current.keys.clear();
    if (document.pointerLockElement) document.exitPointerLock();
    unlockSound();
    setOrdering(true);
  }, []);

  const startCheckout = () => {
    if (!cart.length) {
      toast("Savat bo‘sh. Avval mahsulot tanlang.");
      return;
    }
    if (isBusy(staff.current)) {
      toast("Sotuvchilar hali yo‘lda, biroz kuting.");
      return;
    }
    input.current.keys.clear();
    if (document.pointerLockElement) document.exitPointerLock();
    unlockSound();
    stopSpeech();
    checkout.current = createCheckout(cart);
    // Ovoz skanerlash paytida tayyorlanadi (faqat standart mahsulotlar uchun).
    const builtinCart: CartLine[] = cart.filter((line): line is CartLine =>
      isBuiltinProductId(line.id),
    );
    speech.current = builtinCart.length
      ? speak({ data: { lines: builtinCart } }).then(
          (r) => r.audio,
          () => null,
        )
      : null;
    setVoiceReady(false);
    setScanned(0);
    setPaying(checkout.current.units);
    setGoal({ ...CUSTOMER_SPOT });
    setCartOpen(false);
    setOrdering(false);
  };

  const endCheckout = () => {
    stopSpeech();
    checkout.current = null;
    speech.current = null;
    setPaying(null);
    setGoal(null);
  };

  const sayAgain = useCallback(() => {
    const pending = speech.current;
    void pending?.then((audio) => {
      // Kassa yopilgan bo‘lsa, ovoz chalinmaydi.
      if (!audio || speech.current !== pending) return;
      setVoiceReady(true);
      stopSpeech();
      say(pending);
    });
  }, []);

  const onScan = useCallback(
    (n: number) => {
      beep();
      setScanned(n);
      if (n === checkout.current?.units.length) sayAgain();
    },
    [sayAgain],
  );

  const clip = useCallback(
    (line: SellerSpeech) => {
      const key = JSON.stringify(line);
      const cached = clips.current.get(key);
      if (cached) return cached;
      const audio = sellerVoice({ data: line }).then(
        (r) => r.audio,
        () => null,
      );
      clips.current.set(key, audio);
      // Muvaffaqiyatsiz urinish saqlanmaydi.
      void audio.then((data) => data ?? clips.current.delete(key));
      return audio;
    },
    [sellerVoice],
  );

  const command = (text: string): string => {
    const parsed = parseCommand(text);
    if (parsed.kind === "checkout") {
      startCheckout();
      return cart.length ? "Marhamat, kassaga o‘ting." : "Savat hozircha bo‘sh.";
    }
    const seller = answerer(staff.current);
    const name = seller.name as SellerName;
    if (parsed.kind === "unknown") {
      say(clip({ kind: "unknown", seller: name }));
      return "Uzr, tushunmadim. Masalan: «ikkita olma va bitta non».";
    }

    const { lines } = parsed;
    const missing = parsed.missing.slice(0, 6);
    say(clip({ kind: "accept", seller: name, lines, missing: missing.map((m) => m.id) }));
    const replies: string[] = [];
    if (lines.length) {
      giveOrder(staff.current, lines);
      const list = lines.map((l) => `${l.quantity} ta ${PRODUCTS[l.id].name.toLowerCase()}`);
      replies.push(`Sotuvchilar olib keladi: ${list.join(", ")}.`);
    }
    if (missing.length) {
      const apology = sorry(missing);
      tell(seller, apology);
      replies.push(apology);
    }
    return replies.join(" ");
  };

  // Sotuvchi yo‘lga chiqqanda «Marhamat» ovozi oldindan tayyorlanadi.
  const onTake = useCallback(
    ({ seller, line }: Delivery) => {
      void clip({ kind: "deliver", seller: seller as SellerName, line });
    },
    [clip],
  );

  const onDelivery = useCallback(
    ({ seller, line }: Delivery) => {
      let slots = pickedSlotsRef.current;
      let taken = 0;
      for (let i = 0; i < line.quantity; i++) {
        const res = takeProductSlot(slots, line.id, admin);
        if (!res.picked) break;
        slots = res.next;
        taken += 1;
      }
      if (taken > 0) {
        commitPickedSlots(slots);
        setCart((current) => {
          let next = current;
          for (let i = 0; i < taken; i++) next = addToStoreCart(next, line.id);
          return next;
        });
        toast.success(`${seller} olib keldi: ${PRODUCTS[line.id].name} × ${taken}`);
      } else {
        toast(`${PRODUCTS[line.id].name} javonda qolmagan`);
      }
      say(clip({ kind: "deliver", seller: seller as SellerName, line }));
    },
    [admin, clip, commitPickedSlots],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ctrl + Alt birga bosilganda admin panel ochiladi/yopiladi
      const isCtrlOrAlt =
        e.key === "Control" ||
        e.key === "Alt" ||
        e.code === "ControlLeft" ||
        e.code === "ControlRight" ||
        e.code === "AltLeft" ||
        e.code === "AltRight";
      if (e.ctrlKey && e.altKey && !e.shiftKey && !e.metaKey && isCtrlOrAlt && !e.repeat) {
        e.preventDefault();
        input.current.keys.clear();
        if (document.pointerLockElement) document.exitPointerLock();
        if (adminOpen) {
          closeAdmin();
        } else {
          setAdminOpen(true);
        }
        return;
      }
      const inField =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement;
      if (adminOpen) {
        if (e.key === "Escape") {
          if (editorTool.kind !== "select") {
            setEditorTool({ kind: "select" });
          } else if (selectedTarget) {
            setSelectedTarget(null);
          } else {
            closeAdmin();
          }
          return;
        }
        if (inField || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.code === "KeyR" && !e.repeat) {
          e.preventDefault();
          handleRotateSelected();
          return;
        }
        if ((e.key === "Delete" || e.key === "Backspace") && selectedTarget && !e.repeat) {
          e.preventDefault();
          handleDeleteSelected();
          return;
        }
        return;
      }
      if (welcome || cartOpen || paying || e.ctrlKey || e.metaKey || inField) return;
      if (e.code === "KeyC") openCart();
      if (e.code === "KeyV" && !e.repeat) openOrder();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    welcome,
    cartOpen,
    paying,
    adminOpen,
    editorTool.kind,
    selectedTarget,
    openCart,
    openOrder,
    closeAdmin,
    handleRotateSelected,
    handleDeleteSelected,
  ]);

  const add = useCallback(
    (id: string, meta?: { key?: string; looseId?: string }): boolean => {
      const res = takeProductSlot(pickedSlotsRef.current, id, admin, meta);
      if (!res.picked) {
        const info = getProductInfo(id, admin.products);
        toast(`${info?.name ?? "Mahsulot"} javonda qolmagan`, { id: "out-of-stock" });
        return false;
      }
      commitPickedSlots(res.next);
      setCart((current) => addToStoreCart(current, id));
      return true;
    },
    [admin, commitPickedSlots],
  );

  const pick = useCallback(
    (id: string, meta?: { key?: string; looseId?: string }) => {
      if (!add(id, meta)) return;
      const info = getProductInfo(id, admin.products);
      toast.success(`${info?.name ?? "Mahsulot"} savatga qo‘shildi`, {
        id: "picked",
        duration: 1500,
      });
    },
    [add, admin.products],
  );

  useEffect(() => () => radioEngine.stop(), []);

  const onReady = useCallback(() => setReady(true), []);
  const count = storeCartCount(cart);
  const product = focused ? getProductInfo(focused, admin.products, admin.priceOverrides) : null;
  const playing = !welcome && !cartOpen && !paying && !adminOpen;

  return (
    <main
      className="fixed inset-0 touch-none select-none overflow-hidden overscroll-none bg-secondary"
      data-scene-ready={ready ? "true" : undefined}
    >
      <h1 className="sr-only">Aidex: 3D virtual do‘kon</h1>

      {fontsReady && (
        <Suspense fallback={null}>
          <Scene
            cart={cart}
            admin={admin}
            colliders={colliders}
            input={input}
            active={playing}
            adminMode={adminOpen}
            editorTool={editorTool}
            selectedTarget={selectedTarget}
            onSelectTarget={setSelectedTarget}
            onPlaceShelf={handlePlaceShelf}
            onPlaceEquipment={handlePlaceEquipment}
            onPlaceBanner={handlePlaceBanner}
            onPlaceLooseProduct={handlePlaceLooseProduct}
            onFillShelfLevel={handleFillShelfLevel}
            onCommitMove={handleCommitMove}
            onReady={onReady}
            onFocus={setFocused}
            onPick={pick}
            takenKeys={takenKeys}
            takenLooseIds={takenLooseIds}
            goal={goal}
            crew={{
              staff,
              customer: pose,
              checkout,
              onDelivery,
              onTake,
              onScan,
              customProducts: admin.products,
            }}
          />
        </Suspense>
      )}

      {!welcome && (
        <div className="pointer-events-none absolute inset-0">
          <header className="flex items-start justify-between gap-3 p-3 sm:p-5">
            <div className="flex items-center gap-2 rounded-full bg-card/90 py-1.5 pl-1.5 pr-4 shadow-lg backdrop-blur">
              <BrandMark className="size-9 rounded-full" />
              <span className="font-display text-lg font-bold">Aidex</span>
            </div>
            {!adminOpen && (
              <div className="pointer-events-auto flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="icon"
                  className="size-12 rounded-full shadow-lg"
                  aria-label="Boshqaruv yordami"
                  onClick={() => {
                    input.current.keys.clear();
                    setWelcome(true);
                  }}
                >
                  <CircleHelp />
                </Button>
                <Button
                  className="relative h-12 rounded-full px-4 shadow-lg"
                  aria-label={`Savat, ${count} ta mahsulot`}
                  onClick={openCart}
                >
                  <ShoppingBasket className="size-5!" />
                  <span className="hidden tabular-nums sm:inline">
                    {formatSum(storeCartTotal(cart, admin.products, admin.priceOverrides))}
                  </span>
                  {count > 0 && (
                    <span
                      key={count}
                      className="absolute -right-1 -top-1 grid h-6 min-w-6 animate-in zoom-in-50 place-items-center rounded-full bg-tomato px-1 text-xs font-bold text-tomato-foreground"
                    >
                      {count}
                    </span>
                  )}
                </Button>
              </div>
            )}
          </header>

          {!paying && !adminOpen && count > 0 && (
            <div className="flex justify-end px-3 sm:px-5">
              <Button
                variant="secondary"
                className="pointer-events-auto h-11 rounded-full px-4 shadow-lg"
                onClick={startCheckout}
              >
                <ReceiptText /> Kassaga
              </Button>
            </div>
          )}

          {playing && !ordering && (
            <Button
              className="pointer-events-auto absolute bottom-[calc(1.5rem_+_env(safe-area-inset-bottom))] right-5 size-16 rounded-full bg-tomato text-tomato-foreground shadow-2xl hover:bg-tomato/90"
              aria-label="Sotuvchiga aytish"
              onClick={openOrder}
            >
              <Mic className="size-7!" />
            </Button>
          )}

          {playing && ordering && (
            <OrderPanel touch={touch} onCommand={command} onClose={() => setOrdering(false)} />
          )}

          {paying && (
            <Receipt
              units={paying}
              scanned={scanned}
              customProducts={admin.products}
              priceOverrides={admin.priceOverrides}
              onBack={endCheckout}
              onFinish={() => {
                endCheckout();
                setCart([]);
              }}
              onRepeat={voiceReady ? sayAgain : null}
            />
          )}

          {!paying && !adminOpen && (
            <div
              aria-hidden
              className="absolute left-1/2 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-foreground/50 bg-card"
            />
          )}

          {product && focused && playing && !ordering && (
            <section
              aria-live="polite"
              data-testid="focus-card"
              className={`pointer-events-auto absolute left-1/2 flex w-[min(92vw,25rem)] -translate-x-1/2 animate-in fade-in slide-in-from-bottom-3 items-center gap-3 rounded-3xl bg-card/95 p-3 pl-4 shadow-2xl backdrop-blur ${touch ? "bottom-[calc(9.5rem_+_env(safe-area-inset-bottom))]" : "bottom-8"}`}
            >
              {product.imageUrl && (
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="size-12 shrink-0 rounded-2xl bg-secondary/50 object-contain p-1"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-lg font-bold">{product.name}</p>
                <p className="text-sm text-muted-foreground">
                  <span className="text-base font-extrabold text-tomato">
                    {formatSum(product.price)}
                  </span>{" "}
                  · {product.unit}
                </p>
              </div>
              <Button className="h-12 shrink-0 rounded-full px-5" onClick={() => pick(focused)}>
                <Plus /> Savatga
              </Button>
            </section>
          )}

          {touch && playing && <Joystick input={input} />}

          <StoreRadio
            admin={admin}
            autoStartSignal={enteredCount}
            hidden={welcome || adminOpen || Boolean(paying) || (touch && (playing || cartOpen))}
          />
        </div>
      )}

      {welcome && (
        <div className="absolute inset-0 flex items-end justify-center bg-linear-to-t from-foreground/70 via-foreground/20 to-transparent p-3 sm:items-center sm:justify-start sm:bg-linear-to-r sm:p-10">
          <section className="w-full max-w-md animate-in fade-in slide-in-from-bottom-6 rounded-[2rem] bg-card p-6 shadow-2xl duration-500 sm:p-8">
            <BrandMark className="size-14" />
            <p className="mt-4 font-display text-4xl font-bold leading-none sm:text-5xl">Aidex</p>
            <p className="mt-3 text-muted-foreground">
              Uydan chiqmay do‘kon aylaning: rastalardan yangi mahsulotlarni tanlab, savatga soling.
            </p>
            <dl className="mt-5 space-y-2 text-sm">
              {(touch ? TOUCH_HELP : DESKTOP_HELP).map(([key, action]) => (
                <div key={key} className="flex items-center gap-3">
                  <dt className="w-36 shrink-0 rounded-lg bg-secondary px-2 py-1 text-center font-semibold">
                    {key}
                  </dt>
                  <dd className="text-muted-foreground">{action}</dd>
                </div>
              ))}
            </dl>
            <Button
              className="mt-6 h-14 w-full rounded-full text-base"
              disabled={!ready}
              onClick={() => {
                unlockSound();
                const firstStation = UZBEK_RADIO_STATIONS[0];
                if (firstStation) void radioEngine.start(firstStation);
                setEnteredCount((c) => c + 1);
                setWelcome(false);
              }}
            >
              {ready ? "Do‘konga kirish" : "Do‘kon ochilmoqda…"}
            </Button>
          </section>
        </div>
      )}

      <CartSheet
        open={cartOpen}
        cart={cart}
        customProducts={admin.products}
        priceOverrides={admin.priceOverrides}
        onOpenChange={setCartOpen}
        onAdd={(id) => {
          add(id);
        }}
        onRemove={(id) => {
          commitPickedSlots(restoreProductSlot(pickedSlotsRef.current, id));
          setCart((current) => removeOneFromStoreCart(current, id));
        }}
        onClear={() => {
          commitPickedSlots(restoreSlotsForCart(pickedSlotsRef.current, cart));
          setCart([]);
        }}
        onCheckout={startCheckout}
      />
      {adminOpen && (
        <AdminPanel
          admin={admin}
          tool={editorTool}
          selected={selectedTarget}
          onToolChange={setEditorTool}
          onSelectTarget={setSelectedTarget}
          onStartMove={handleStartMove}
          onRotateSelected={handleRotateSelected}
          onDuplicateSelected={handleDuplicateSelected}
          onDeleteSelected={handleDeleteSelected}
          onChange={updateAdmin}
          onClose={closeAdmin}
        />
      )}
      <Toaster position="top-center" offset={{ top: 80 }} mobileOffset={{ top: 140 }} />
    </main>
  );
}
