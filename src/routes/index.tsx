import { createFileRoute } from "@tanstack/react-router";
import { Icon } from "@/components/icon";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggleButton } from "@/components/theme-toggle-button";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  HabitOverview,
  HabitViewCycleButton,
  shiftOverviewMode,
  type OverviewMode,
} from "@/features/habits/habit-overview";
import { requestSidebarOpen } from "@/lib/navigation/sidebar-return";
import { useSideSwipe } from "@/hooks/use-side-swipe";
import { HabitFormDialog } from "@/features/habits/habit-form-dialog";
import { InstallAppButton } from "@/features/pwa/install-app-button";
import { useHabitsView, useToday } from "@/features/habits/use-habits";
import { ReminderBanner } from "@/features/reminders/reminder-banner";
import { lastDays, parseDayKey } from "@/lib/date/day-key";
import {
  archiveHabit,
  moveHabitToTrash,
  restoreFromTrash,
  restoreHabit,
} from "@/lib/db/habits-repo";
import type { Habit } from "@/lib/db/schema";
import { arabicFmt, num } from "@/lib/format/numbers";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "عادة من ناوي | متتبع عادات عربي بسيط يعمل دون إنترنت" },
      {
        name: "description",
        content:
          "عادة من ناوي متتبع عادات عربي هادئ: اختر عادة صغيرة، سجّل إنجازك يومًا بيوم، واحفظ بياناتك على جهازك دون حساب أو إنترنت.",
      },
      { name: "robots", content: "index,follow" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Nawy ناوي" },
      { property: "og:locale", content: "ar_EG" },
      { property: "og:title", content: "عادة من ناوي | متتبع عادات عربي بسيط يعمل دون إنترنت" },
      {
        property: "og:description",
        content:
          "عادة من ناوي متتبع عادات عربي هادئ: اختر عادة صغيرة، سجّل إنجازك يومًا بيوم، واحفظ بياناتك على جهازك دون حساب أو إنترنت.",
      },
      { property: "og:url", content: "https://ada.nawy.app/" },
      { property: "og:image", content: "https://ada.nawy.app/og-cover.png" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content: "غلاف عادة من ناوي، متتبع عادات عربي بسيط يعمل دون إنترنت",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "عادة من ناوي | متتبع عادات عربي بسيط يعمل دون إنترنت" },
      {
        name: "twitter:description",
        content:
          "عادة من ناوي متتبع عادات عربي هادئ: اختر عادة صغيرة، سجّل إنجازك يومًا بيوم، واحفظ بياناتك على جهازك دون حساب أو إنترنت.",
      },
      { name: "twitter:image", content: "https://ada.nawy.app/og-cover.png" },
    ],
    links: [{ rel: "canonical", href: "https://ada.nawy.app/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "عادة",
          alternateName: "Nawy Habit",
          url: "https://ada.nawy.app/",
          applicationCategory: "HealthApplication",
          operatingSystem: "Web",
          inLanguage: "ar",
          description: "متتبع عادات عربي هادئ يعمل دون إنترنت ويحفظ البيانات على جهاز المستخدم.",
          isPartOf: { "@type": "WebSite", name: "Nawy ناوي", url: "https://nawy.app/" },
          sameAs: ["https://www.facebook.com/nawy.dev", "https://github.com/nawy-dev/ada"],
        }),
      },
    ],
  }),
  component: TodayPage,
});

const dateFmt = arabicFmt({ weekday: "long", day: "numeric", month: "long" });
function TodayPage() {
  const today = useToday();
  const view = useHabitsView();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [overviewMode, setOverviewMode] = useState<OverviewMode>("cards");

  useEffect(() => {
    // Clear the old saved layout preference so the restored card grid is shown.
    try {
      window.localStorage.removeItem("nawy-habit-overview-mode-v2");
    } catch {
      // The default card grid remains active for this session.
    }
  }, []);

  const chooseOverviewMode = (mode: OverviewMode) => {
    setOverviewMode(mode);
  };

  // Swipe ladder: from the left side goes to the next view (cards > list > compact) and stops at the
  // last one; from the right side goes back one view, and at the main view opens the side menu.
  useSideSwipe({
    left: () => {
      if (!view || view.habits.length === 0) return;
      const next = shiftOverviewMode(overviewMode, 1);
      if (next) chooseOverviewMode(next);
    },
    right: () => {
      const hasHabits = !!view && view.habits.length > 0;
      const prev = hasHabits ? shiftOverviewMode(overviewMode, -1) : null;
      if (prev) chooseOverviewMode(prev);
      else requestSidebarOpen();
    },
  });

  const openNew = () => setDialogOpen(true);

  async function archiveFromMenu(habit: Habit) {
    try {
      await archiveHabit(habit.id);
      toast(`أُرشفت «${habit.name}»`, {
        action: {
          label: "تراجع",
          onClick: () => {
            void restoreHabit(habit.id).catch((error) => {
              console.error(error);
              toast.error("تعذّرت استعادة العادة");
            });
          },
        },
      });
    } catch (error) {
      console.error(error);
      toast.error("تعذّرت أرشفة العادة");
    }
  }

  async function trashFromMenu(habit: Habit) {
    try {
      await moveHabitToTrash(habit.id);
      toast(`نُقلت «${habit.name}» إلى سلة المحذوفات`, {
        action: {
          label: "تراجع",
          onClick: () => {
            void restoreFromTrash(habit.id).catch((error) => {
              console.error(error);
              toast.error("تعذّرت استعادة العادة");
            });
          },
        },
      });
    } catch (error) {
      console.error(error);
      toast.error("تعذّر نقل العادة إلى سلة المحذوفات");
    }
  }

  async function shareFromMenu(habit: Habit) {
    const shareText = `ناوي ألتزم بـ «${habit.name}» باستخدام تطبيق عادة من ناوي.`;
    const appUrl = "https://ada.nawy.app/";

    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: `عادة — ${habit.name}`,
          text: shareText,
          url: appUrl,
        });
        return;
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${shareText}\n${appUrl}`);
        toast.success("نُسخت تفاصيل العادة للمشاركة");
        return;
      }

      toast.error("المشاركة غير متاحة على هذا الجهاز");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error(error);
      toast.error("تعذّرت مشاركة العادة");
    }
  }

  const doneCount =
    today && view
      ? view.habits.filter((habit) => view.daysByHabit.get(habit.id)?.has(today)).length
      : 0;
  const totalCount = view?.habits.length ?? 0;
  const recentDays = today ? lastDays(today, 5) : [];

  return (
    <main className="mx-auto min-h-[100dvh] max-w-2xl touch-pan-y touch-pinch-zoom px-4 pb-[calc(env(safe-area-inset-bottom)+6.5rem)] pt-5 sm:px-5">
      <header className="mb-5 flex items-center justify-between gap-3">
        <div
          dir="rtl"
          role="group"
          aria-label="أدوات التطبيق"
          className="flex shrink-0 items-center justify-start gap-2"
        >
          <AppSidebar swipeToOpen={false} />
          <ThemeToggleButton />
          {view && totalCount > 0 && (
            <HabitViewCycleButton value={overviewMode} onChange={chooseOverviewMode} />
          )}
          <InstallAppButton />
        </div>
        <div className="min-w-0 text-end">
          <div className="flex items-center justify-end gap-2">
            <h1 className="text-xl font-bold leading-tight tracking-tight">اليوم</h1>
            {view && totalCount > 0 && (
              <span
                className={`inline-flex h-5 items-center gap-0.5 rounded-full px-2 text-[11px] font-semibold tabular-nums ${
                  doneCount === totalCount
                    ? "bg-primary text-primary-foreground"
                    : "bg-accent text-primary"
                }`}
                role="status"
                aria-label={`أنجزت ${num(doneCount)} من ${num(totalCount)} عادة اليوم`}
              >
                {doneCount === totalCount && <Icon name="check" className="size-3" />}
                {num(doneCount)}/{num(totalCount)}
              </span>
            )}
          </div>
          <time
            dateTime={today ?? undefined}
            className="mt-0.5 block truncate text-xs font-medium text-muted-foreground"
          >
            {today ? dateFmt.format(parseDayKey(today)) : "\u00a0"}
          </time>
        </div>
      </header>

      {view && today && (
        <ReminderBanner today={today} unfinished={totalCount - doneCount} total={totalCount} />
      )}

      {!view || !today ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-16 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : totalCount === 0 ? (
        <section className="rounded-[1.5rem] border border-dashed bg-card px-6 py-12 text-center">
          <span
            className="mx-auto grid size-14 place-items-center rounded-2xl bg-accent"
            aria-hidden
          >
            <span className="size-3 rounded-full bg-primary" />
          </span>
          <h2 className="mt-4 text-lg font-bold">ابدأ بعادة واحدة</h2>
          <p className="mx-auto mt-1 max-w-xs text-sm leading-6 text-muted-foreground">
            اختر عادة صغيرة تريد المواظبة عليها، وسجّل إنجازك يومًا بيوم.
          </p>
          <Button className="mt-6 rounded-full px-5" onClick={openNew}>
            <Icon name="add" className="size-5" />
            أضف أول عادة
          </Button>
        </section>
      ) : (
        <>
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="text-sm font-semibold">عاداتك</h2>
            <span className="text-[11px] text-muted-foreground">{num(totalCount)} عادة</span>
          </div>
          <HabitOverview
            mode={overviewMode}
            habits={view.habits}
            daysByHabit={view.daysByHabit}
            totalsByHabit={view.totalsByHabit}
            recentDays={recentDays}
            today={today}
            onEditHabit={setEditingHabit}
            onArchiveHabit={(habit) => void archiveFromMenu(habit)}
            onDeleteHabit={(habit) => void trashFromMenu(habit)}
            onShareHabit={(habit) => void shareFromMenu(habit)}
          />
        </>
      )}

      {view && totalCount > 0 && (
        <Button
          type="button"
          onClick={openNew}
          size="icon"
          aria-label="إضافة عادة"
          title="إضافة عادة"
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+1.25rem)] end-4 z-40 size-14 rounded-full p-0 shadow-xl transition-transform active:scale-[0.98] sm:end-6"
        >
          <Icon name="add" className="size-7" />
        </Button>
      )}

      <HabitFormDialog open={dialogOpen} onOpenChange={setDialogOpen} habit={null} />
      <HabitFormDialog
        open={editingHabit !== null}
        onOpenChange={(open) => {
          if (!open) setEditingHabit(null);
        }}
        habit={editingHabit}
      />
    </main>
  );
}
