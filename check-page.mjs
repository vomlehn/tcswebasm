// Checks that the built page starts each example, as GitHub Pages will
// serve it: from a server that sends no isolation headers, so that coi.js,
// the page's service worker, must isolate it first.
//
//   node check-page.mjs [CHECK...]
//
// Each CHECK is an example's name, or the name of one of the other checks
// in OTHERS below, such as "fresh files"; every check is run where none is
// named. For each example, headless Chrome loads the page and waits for it
// to be isolated and for the example's windows to be shown and drawn; and
// it fails where the page throws, or panics, in the page or any of its
// workers. The other checks check that an address naming an example the
// page does not run starts nothing and says why, and that the page's
// service worker never hands the page a cached file the server has changed
// since. It exits 0 where every check passes, and 1 where any fails, saying
// why. Chrome is the one CHROME names, or google-chrome.

import { spawn, execFileSync } from "node:child_process";
import { rm, utimes, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import puppeteer from "puppeteer-core";

// The examples, and how many windows each shows when it has started.
const EXAMPLES = {
	thermostat: 3,
	lander: 2,
	"xmas-lander": 2,
	beacon: 1,
	tees: 2,
	minimal: 2,
};
// Where the page is served while it is checked.
const PORT = 8123;
// How long an example has to start, and then to keep running without a
// panic, in milliseconds.
const START_MS = 90000;
const RUN_MS = 10000;
// What, said in the console of the page or a worker, is a failure: a Rust
// panic, or WebAssembly stopping.
const FAILED = /panicked at|RuntimeError|unreachable executed/;
// A name no example has, for the page to refuse.
const UNKNOWN = "no-such-example";
// A file the freshness check writes into web/, changes and removes.
const FRESH = "web/fresh-check.txt";

/**
 * Starts a file server for web/, sending no isolation headers, as GitHub
 * Pages does not.
 *
 * @return {Promise<import("node:child_process").ChildProcess>}  The
 *         server, once it listens: it says "Serving HTTP on" once it has
 *         bound its port, unbuffered, and exits where it cannot.
 */
function serve() {
	const server = spawn("python3", ["-u", "-m", "http.server", "--bind",
					 "127.0.0.1", "--directory", "web",
					 String(PORT)],
			     { stdio: ["ignore", "pipe", "ignore"] });
	return new Promise((resolve, reject) => {
		const failed = (why) => {
			server.kill();
			reject(new Error(`the file server did not start: ${why}`));
		};
		const timer = setTimeout(() => failed("it said nothing"),
					 10000);
		server.on("exit", (code) => {
			clearTimeout(timer);
			failed(`it exited, ${code}`);
		});
		createInterface({ input: server.stdout }).on("line", (line) => {
			if (line.startsWith("Serving HTTP on")) {
				clearTimeout(timer);
				server.removeAllListeners("exit");
				resolve(server);
			}
		});
	});
}

/**
 * Counts the colours in a picture, up to a limit.
 *
 * @param {import("puppeteer-core").Page} page  A page to count them in.
 * @param {string} png                          The picture, base64 PNG.
 * @return {Promise<number>}  The colours seen, at most 16.
 */
function colours(page, png) {
	return page.evaluate(async (data) => {
		const image = new Image();
		image.src = `data:image/png;base64,${data}`;
		await image.decode();
		const canvas = new OffscreenCanvas(image.width, image.height);
		const context = canvas.getContext("2d");
		context.drawImage(image, 0, 0);
		const pixels = context.getImageData(0, 0, image.width,
						    image.height).data;
		const seen = new Set();
		for (let i = 0; i < pixels.length && seen.size < 16; i += 4) {
			seen.add((pixels[i] << 16) | (pixels[i + 1] << 8) |
				 pixels[i + 2]);
		}
		return seen.size;
	}, png);
}

/**
 * Opens the page in a context of its own, listening for what goes wrong.
 *
 * @param {import("puppeteer-core").Browser} browser  Chrome, to load it in.
 * @return {Promise<{context: import("puppeteer-core").BrowserContext,
 *                   page: import("puppeteer-core").Page,
 *                   wrong: string[], errors: string[]}>}
 *         The page, not yet loaded; what it throws, or says of a panic, is
 *         added to wrong as it happens, and everything it says as an error
 *         is added to errors, and to wrong too unless the caller takes it
 *         out.
 */
async function open(browser) {
	const context = await browser.createBrowserContext();
	const page = await context.newPage();
	await page.setViewport({ width: 1400, height: 1000 });
	const opened = { context, page, wrong: [], errors: [] };
	const heard = (where) => (message) => {
		const text = message.text();
		if (message.type() === "error") {
			opened.errors.push(text);
		}
		if (message.type() === "error" || FAILED.test(text)) {
			opened.wrong.push(`${where} said: ${text.slice(0, 400)}`);
		}
	};
	page.on("console", heard("the page"));
	page.on("pageerror", (error) =>
		opened.wrong.push(`the page threw: ${error.message}`));
	page.on("workercreated", (worker) => worker.on("console",
							heard("a worker")));
	return opened;
}

/**
 * Loads the page at an address, and waits for it to be isolated, through
 * coi.js's reload.
 *
 * @param {import("puppeteer-core").Page} page  The page.
 * @param {string} query                        The address's query, from
 *                                              its "?".
 * @param {(page: import("puppeteer-core").Page) => boolean} ready
 *        What else to wait for, run in the page.
 * @param {*} argument                          What to give ready.
 */
async function load(page, query, ready, argument) {
	await page.goto(`http://127.0.0.1:${PORT}/${query}`);
	await page.waitForFunction(ready,
		{ timeout: START_MS, polling: "mutation" }, argument);
}

/**
 * Says what a check found where it could not go on.
 *
 * @param {import("puppeteer-core").Page} page  The page.
 * @param {Error} error                         Why it could not.
 * @return {Promise<string>}  That, with whether the page was isolated and
 *                            how many windows it showed.
 */
async function stopped(page, error) {
	const state = await page.evaluate(() => ({
		isolated: crossOriginIsolated,
		shown: document.querySelectorAll(".window:not([hidden])")
			.length,
	})).catch(() => null);
	return `it did not start: ${error.message}` +
		(state ? `; isolated ${state.isolated},` +
		 ` ${state.shown} windows shown` : "");
}

/**
 * Checks one example.
 *
 * @param {import("puppeteer-core").Browser} browser  Chrome, to load it in.
 * @param {string} name                               The example's name.
 * @param {number} windows                            How many windows it
 *                                                    shows once started.
 * @return {Promise<string[]>}  What is wrong with it: empty where it passes.
 */
async function check(browser, name, windows) {
	const { context, page, wrong } = await open(browser);
	try {
		// Isolated, and every window shown at its own size rather than
		// a canvas's default 300 by 150.
		await load(page, `?example=${name}`, (count) =>
			crossOriginIsolated &&
			[...document.querySelectorAll(".window")]
				.filter((frame) => !frame.hidden &&
					frame.querySelector("canvas")?.width !==
					300).length >= count, windows);
		await sleep(RUN_MS);
		const shown = await page.$$(".window:not([hidden]) canvas");
		for (const [index, canvas] of shown.entries()) {
			const png = await canvas.screenshot({ encoding: "base64" });
			if (await colours(page, png) < 3) {
				wrong.push(`window ${index + 1} is not drawn`);
			}
		}
	} catch (error) {
		wrong.push(`${await stopped(page, error)} of ${windows}`);
	}
	await context.close();
	return wrong;
}

/**
 * Checks that an address naming an example the page does not run starts
 * nothing, rather than another example, and says why in the page and as
 * an error in the console.
 *
 * @param {import("puppeteer-core").Browser} browser  Chrome, to load it in.
 * @return {Promise<string[]>}  What is wrong: empty where it passes.
 */
async function checkUnknown(browser) {
	const { context, page, wrong, errors } = await open(browser);
	const said = `There is no example "${UNKNOWN}" here`;
	try {
		await load(page, `?example=${UNKNOWN}`, (text) =>
			crossOriginIsolated && document.getElementById("about")
				.textContent.startsWith(text), said);
		await sleep(RUN_MS);
		const shown = await page.$$(".window:not([hidden])");
		if (shown.length) {
			wrong.push(`${shown.length} windows were shown, not none`);
		}
		const marked = await page.$eval("#about",
						(about) => about.className);
		if (marked !== "error") {
			wrong.push(`the message is marked "${marked}", not` +
				   ` "error"`);
		}
		// The one error expected is the message itself.
		const others = wrong.filter((why) => !why.includes(said));
		if (!errors.some((text) => text.includes(said))) {
			others.push("the console was not told why");
		}
		wrong.splice(0, wrong.length, ...others);
	} catch (error) {
		wrong.push(await stopped(page, error));
	}
	await context.close();
	return wrong;
}

/**
 * Checks that the page's service worker never hands the page a cached copy
 * of one of its files once the server has a newer one: a browser left to
 * itself keeps a file served with no Cache-Control, as both serve.py and
 * this check's server serve it, for a tenth of its age since it last
 * changed, unchecked; GitHub Pages lets it keep one ten minutes.
 *
 * @param {import("puppeteer-core").Browser} browser  Chrome, to load it in.
 * @return {Promise<string[]>}  What is wrong: empty where it passes.
 */
async function checkFresh(browser) {
	const { context, page, wrong } = await open(browser);
	// Written a year ago, and rewritten a day later: a copy fetched in
	// between would be kept unchecked for weeks.
	const year = new Date(Date.now() - 365 * 24 * 3600 * 1000);
	const dayLater = new Date(year.getTime() + 24 * 3600 * 1000);
	const fetched = () => page.evaluate(async (path) =>
		(await fetch(path)).text(), FRESH.replace(/^web\//, ""));
	try {
		// Loaded where it starts no example, so that it is quick.
		await load(page, `?example=${UNKNOWN}`,
			   () => crossOriginIsolated &&
				   navigator.serviceWorker.controller !== null);
		await writeFile(FRESH, "old\n");
		await utimes(FRESH, year, year);
		const before = await fetched();
		await writeFile(FRESH, "new\n");
		await utimes(FRESH, dayLater, dayLater);
		const after = await fetched();
		if (before !== "old\n" || after !== "new\n") {
			wrong.push(`the page was given "${before.trim()}" and` +
				   ` then "${after.trim()}", not "old" and` +
				   ` then "new": a changed file was taken` +
				   ` from the cache`);
		}
	} catch (error) {
		wrong.push(await stopped(page, error));
	} finally {
		await rm(FRESH, { force: true });
	}
	// The page's own refusal of the address is not this check's business.
	const others = wrong.filter((why) => !why.includes("no example"));
	await context.close();
	return others;
}

// The checks beyond the examples, by name.
const OTHERS = {
	"an unknown example": checkUnknown,
	"fresh files": checkFresh,
};

/**
 * Checks the examples named on the command line, or all of them and the
 * other checks.
 *
 * @return {Promise<number>}  0 where every check passes, 1 where any fails.
 */
async function main() {
	const names = process.argv.slice(2);
	for (const name of names) {
		if (!(name in EXAMPLES) && !(name in OTHERS)) {
			console.error(`check-page: no example ${name}`);
			return 1;
		}
	}
	const chrome = process.env.CHROME ??
		execFileSync("which", ["google-chrome"]).toString().trim();
	const server = await serve();
	// Headless Chrome has no GPU: WebGL is drawn in software, which
	// Chrome now asks to be told is wanted.
	const browser = await puppeteer.launch({
		executablePath: chrome,
		args: ["--enable-unsafe-swiftshader"],
	});
	let failed = 0;
	const checks = (names.length ? names
		: [...Object.keys(EXAMPLES), ...Object.keys(OTHERS)])
		.map((name) => [name, name in OTHERS
			? () => OTHERS[name](browser)
			: () => check(browser, name, EXAMPLES[name])]);
	try {
		for (const [name, run] of checks) {
			const wrong = await run();
			if (wrong.length) {
				failed = 1;
				console.log(`FAIL ${name}`);
				for (const why of wrong) {
					console.log(`  ${why}`);
				}
			} else {
				console.log(`ok   ${name}`);
			}
		}
	} finally {
		await browser.close();
		server.kill();
	}
	return failed;
}

process.exitCode = await main();
