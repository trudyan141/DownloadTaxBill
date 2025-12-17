/* eslint-disable no-console */
import { chromium, type Page } from "playwright";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

type Mode = "mua-vao" |  "ban-ra";

type Config = {
  url: string;
  fromDate: string;
  toDate: string;
  mode: Mode;
  outDir: string;
  headless: boolean;
  slowMo: number;
  retries: number;
};

const DEFAULT_CONFIG: Config = {
  url: "https://hoadondientu.gdt.gov.vn/tra-cuu/tra-cuu-hoa-don",
  fromDate: "01/12/2025",
  toDate: "17/12/2025",
  mode: "mua-vao",
  outDir: path.resolve(process.cwd(), "HoaDon"),
  headless: false,
  slowMo: 0,
  retries: 2,
};

function log(msg: string) {
  const now = new Date().toLocaleTimeString("vi-VN", { hour12: false });
  console.log(`[${now}] ${msg}`);
}

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

function ddmmyyyy_to_yyyy_mm_dd(ddmmyyyy: string) {
  const m = ddmmyyyy.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return ddmmyyyy.replaceAll("/", "-");
  const dd = m[1].padStart(2, "0");
  const mm = m[2].padStart(2, "0");
  const yyyy = m[3];
  return `${yyyy}-${mm}-${dd}`;
}

function yyyy_mm_from_ddmmyyyy(ddmmyyyy: string) {
  const ymd = ddmmyyyy_to_yyyy_mm_dd(ddmmyyyy);
  const [y, m] = ymd.split("-");
  return `${y}-${m}`;
}

async function waitEnter(promptMsg: string) {
  log(promptMsg);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await new Promise<void>((resolve) => rl.question("➡️  Nhấn Enter để tiếp tục... ", () => resolve()));
  rl.close();
}

function parseArgs(): Partial<Config> {
  const args = process.argv.slice(2);
  const out: Partial<Config> = {};
  for (const a of args) {
    const [k, v] = a.split("=");
    if (!k) continue;
    const key = k.replace(/^--/, "");
    if (key === "from") out.fromDate = v;
    if (key === "to") out.toDate = v;
    if (key === "mode") out.mode = v as Mode;
    if (key === "outDir") out.outDir = v;
    if (key === "headless") out.headless = v === "1" || v === "true";
    if (key === "slowMo") out.slowMo = Number(v || 0);
  }
  return out;
}

async function gotoAndMaybeLogin(page: Page, url: string) {
  log(`🌐 Open: ${url}`);
  await page.goto(url, { waitUntil: "domcontentloaded" });
  const hasTabs = await page.locator('text=Tra cứu hóa đơn điện tử mua vào').first().isVisible().catch(() => false);
  if (!hasTabs) {
    await waitEnter("🔐 Có vẻ bạn chưa đăng nhập (hoặc bị redirect). Hãy login thủ công trong browser vừa mở.");
    await page.waitForLoadState("domcontentloaded");
  }
}

async function clickTab(page: Page, mode: Mode) {
  const tabText = mode === "mua-vao" ? "Tra cứu hóa đơn điện tử mua vào" : "Tra cứu hóa đơn điện tử bán ra";
  log(`🧭 Switch tab: ${tabText}`);
  const tab = page.getByText(tabText, { exact: true }).first();
  await tab.click();
  await page.waitForTimeout(400);
}

async function setDateRange(page: Page, mode: Mode, fromDate: string, toDate: string) {
  log(`📅 Please set dates manually: ${fromDate} -> ${toDate}`);
  console.log(`\n📌 Set these dates in the form:\n   From: ${fromDate}\n   To: ${toDate}\n`);
  await waitEnter(`Press Enter after setting dates...`);
  log(`✅ Continuing...`);
}

async function clickSearch(page: Page, mode: Mode) {
  log("🔎 Click search");
  const searchBtn = page.getByRole('button', { name: 'Tìm kiếm', exact: true });
  await searchBtn.click();
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(800);
}

async function readTotalResults(page: Page, mode: Mode): Promise<number> {
  try {
    const txt = await page.getByText(/Có \d+ kết quả/).first().textContent({ timeout: 5000 });
    const m = (txt || "").match(/(\d+)/);
    const total = m ? Number(m[1]) : 0;
    log(`📊 Total results: ${total}`);
    return total;
  } catch {
    log(`⚠️ Could not read total results`);
    return 0;
  }
}

function rowKeyFromCells(date: string, kyHieu: string, soHoaDon: string, mstBan: string) {
  return `${date}|${kyHieu}|${soHoaDon}|${mstBan}`.replace(/\s+/g, "");
}

function sanitizeFileName(s: string) {
  return s.replace(/[<>:"/\\|?*\x00-\x1F]/g, "_").trim();
}

async function openInvoiceFromSelectedRow(page: Page, printBtn: ReturnType<Page["locator"]>) {
  // Wait for popup when clicking Print button
  log(`⏳ Clicking print button and waiting for popup...`);
  const popupPromise = page.context().waitForEvent('page', { timeout: 15000 });
  
  await printBtn.click();
  
  // DON'T close modal here - it might kill the popup script or cause race conditions
  // We will close the modal AFTER we are done with the popup
  
  try {
    const popup = await popupPromise;
    await popup.waitForLoadState('domcontentloaded', { timeout: 30000 });
    log(`✅ Print popup opened`);
    return { invoicePage: popup, isModal: false };
  } catch (e) {
    log(`⚠️ No popup, checking if rendered in-page...`);
    await page.waitForTimeout(1000);
    
    // Check if invoice rendered in same page
    const isInvoiceHere = await page.locator("text=HOÁ ĐƠN").first().isVisible().catch(() => false);
    if (isInvoiceHere) {
      log(`✅ Invoice rendered in-page`);
      return { invoicePage: page, isModal: false };
    }
    
    throw new Error("Không mở được popup hoặc in-page invoice");
  }
}

async function saveInvoicePdf(invoicePage: Page, outPath: string) {
  log(`� Preparing to save PDF from invoice page...`);
  
  // invoicePage is now a popup/new tab with full invoice content
  // Wait for content to fully load
  await invoicePage.waitForTimeout(1000);
  
  log(`💾 Generating PDF...`);
  await invoicePage.pdf({
    path: outPath,
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: "10mm", bottom: "10mm", left: "10mm", right: "10mm" },
  });
  
  log(`✅ PDF saved`);
}

async function closeInvoicePopup(page: Page, isModal: boolean) {
  // Close popup/tab after PDF generation
  if (!isModal) {
    const pages = page.context().pages();
    if (pages.length > 1) {
      log(`🔽 Closing invoice popup...`);
      await pages[pages.length - 1].close().catch(() => {});
      await page.waitForTimeout(300);
      log(`✅ Popup closed`);
    }
  }
  // If in-page invoice, no need to close anything
}

async function clickNextPageIfAvailable(page: Page, mode: Mode): Promise<boolean> {
  const nextBtn = page.getByRole('button', { name: 'icon: right' });
  try {
    const visible = await nextBtn.isVisible().catch(() => false);
    if (!visible) return false;
    const disabled = await nextBtn.isDisabled().catch(() => false);
    if (disabled) return false;
    log("➡️ Next page");
    await nextBtn.click();
    await page.waitForTimeout(900);
    return true;
  } catch {
    return false;
  }
}

async function processAllPages(page: Page, cfg: Config) {
  const processed = new Set<string>();
  const savedFiles: string[] = [];
  
  // Button "In hóa đơn" (Print Invoice) - nth(6) instead of nth(5) "Xem hóa đơn" (View)
  // This button opens new tab with full invoice for complete PDF
  const printBtn = page.getByRole('button').filter({ hasText: /^$/ }).nth(6);
  log(`✓ Using PRINT button selector: icon-only button nth(6)`);

  let pageIndex = 1;
  while (true) {
    log(`📄 Processing page ${pageIndex}`);

    // Fetch rows ONCE at start of page
    const allRows = await page.getByRole('row').all();
    const dataRows = [];
    for (const row of allRows) {
      const tdCount = await row.locator('td').count();
      if (tdCount > 0) dataRows.push(row);
    }

    const count = dataRows.length;
    log(`🧾 Data rows on this page: ${count}`);

    if (count === 0) {
      log("⚠️ No data rows found.");
      break;
    }

    // Process each row IN ORDER
    for (let i = 0; i < count; i++) {
      const row = dataRows[i];
      const cells = row.locator("td");
      const cellCount = await cells.count();
      if (cellCount < 6) continue;

      const kyHieu = (await cells.nth(3).innerText().catch(() => "")).trim();
      const soHoaDon = (await cells.nth(4).innerText().catch(() => "")).trim();
      const ngayLap = (await cells.nth(5).innerText().catch(() => "")).trim();
      const mstBan = (await cells.nth(1).innerText().catch(() => "")).trim() || "UNKNOWN";

      const key = rowKeyFromCells(ngayLap, kyHieu, soHoaDon, mstBan);
      if (processed.has(key)) {
        log(`⏭️ Skip (already processed): ${kyHieu}-${soHoaDon}`);
        continue;
      }

      let ok = false;
      for (let attempt = 1; attempt <= cfg.retries + 1; attempt++) {
        try {
          log(`➡️ Page ${pageIndex} - Row ${i + 1}/${count}: ${kyHieu}-${soHoaDon} | ${ngayLap} | MST ${mstBan}`);

          await cells.nth(0).click();
          await page.waitForTimeout(800);

          await printBtn.waitFor({ state: "visible", timeout: 5000 });
          const disabled = await printBtn.isDisabled().catch(() => false);
          if (disabled) throw new Error("Print button disabled");

          const { invoicePage, isModal } = await openInvoiceFromSelectedRow(page, printBtn);

          const yyyyMm = yyyy_mm_from_ddmmyyyy(ngayLap || cfg.fromDate);
          const folder = path.join(cfg.outDir, yyyyMm);
          ensureDir(folder);
          const ymd = ddmmyyyy_to_yyyy_mm_dd(ngayLap || cfg.fromDate);
          const fileName = sanitizeFileName(`${ymd}_${kyHieu}_${soHoaDon}_${mstBan}.pdf`);
          const outPath = path.join(folder, fileName);

          await invoicePage.waitForTimeout(500);
          await saveInvoicePdf(invoicePage, outPath);
          log(`✅ Saved: ${outPath}`);
          savedFiles.push(outPath);

          // Close modal or popup
          await closeInvoicePopup(page, isModal);
          
          // CRITICAL: Ensure no modal is left on the main page (it blocks the next row click)
          // Even if we used a popup, the main page might show a "Loading" or "View" modal
          try {
            const modal = page.locator('.ant-modal-wrap, .ant-modal-mask, .ant-modal').first();
            if (await modal.isVisible({ timeout: 1000 }).catch(() => false)) {
              log(`🧹 Cleaning up lingering modal on main page...`);
              // Try clicking close button of the modal
              await page.locator('.ant-modal-close').click({ timeout: 2000 }).catch(() => {});
              // If still visible, try clicking backdrop
              if (await modal.isVisible().catch(() => false)) {
                 await page.mouse.click(50, 50);
              }
              await page.waitForTimeout(500);
            }
          } catch (e) {
            // Ignore cleanup errors
          }

          processed.add(key);
          ok = true;
          break;
        } catch (e: any) {
          log(`❌ Error row ${i + 1}: ${e?.message || e}`);
          if (attempt <= cfg.retries) {
            log(`⚠️ Retry ${attempt}/${cfg.retries}`);
            const pages = page.context().pages();
            for (const p of pages.slice(1)) await p.close().catch(() => {});
            await page.waitForTimeout(800);
            continue;
          }
        }
      }

      if (!ok) {
        log(`🚨 Failed: ${kyHieu}-${soHoaDon}`);
      } else {
        log(`✅ Successfully completed row ${i + 1}/${count}`);
      }
      
      // Debug: Explicitly log we're about to continue to next iteration
      if (i < count - 1) {
        log(`🔄 Continuing to next row (${i + 2}/${count})...`);
      } else {
        log(`🏁 Last row on this page completed`);
      }
    }
    
    log(`✅ Finished processing all ${count} rows on page ${pageIndex}`);
    const moved = await clickNextPageIfAvailable(page, cfg.mode);
    if (!moved) break;
    pageIndex++;
    await page.waitForTimeout(1000);
  }

  return { processedCount: processed.size, savedFiles };
}

async function main() {
  const cfg: Config = { ...DEFAULT_CONFIG, ...parseArgs() };
  ensureDir(cfg.outDir);
  const authStatePath = path.join(cfg.outDir, ".auth-state.json");
  log(`⚙️ Config: mode=${cfg.mode}, from=${cfg.fromDate}, to=${cfg.toDate}`);

  let contextOptions: any = { viewport: { width: 1400, height: 900 }, locale: "vi-VN" };
  if (fs.existsSync(authStatePath)) {
    log(`🔑 Loading saved auth from ${authStatePath}`);
    contextOptions.storageState = authStatePath;
  }

  const browser = await chromium.launch({ headless: cfg.headless, slowMo: cfg.slowMo });
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();

  try {
    await gotoAndMaybeLogin(page, cfg.url);
    if (!fs.existsSync(authStatePath)) {
      log(`💾 Saving auth state`);
      await context.storageState({ path: authStatePath });
    }

    await clickTab(page, cfg.mode);
    
    // Loop for continuous use - user can run multiple searches
    while (true) {
      await setDateRange(page, cfg.mode, cfg.fromDate, cfg.toDate);
      await clickSearch(page, cfg.mode);

      const total = await readTotalResults(page, cfg.mode);
      if (total === 0) {
        log("✅ No invoices found");
      } else {
        const result = await processAllPages(page, cfg);
        log(`🎉 Done. Saved ${result.processedCount} PDFs.`);
      }
      
      log(`\n📌 Set new dates and press Enter to search again, or Ctrl+C to exit.\n`);
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      await new Promise<void>((resolve) => rl.question("➡️  Press Enter to continue... ", () => resolve()));
      rl.close();
    }
  } catch (error) {
    log(`❌ Error: ${error}`);
    throw error;
  }
}

main().catch((e) => {
  log(`💥 Fatal: ${e?.message || e}`);
  process.exit(1);
});
