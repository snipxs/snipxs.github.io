(() => {
  const header = document.querySelector("[data-menu]");
  const menuButton = header?.querySelector("[data-menu-button]");

  if (menuButton) {
    const setMenuOpen = (open) => {
      header.toggleAttribute("data-menu-open", open);
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.textContent = open ? "Close menu" : "Menu";
    };

    header.setAttribute("data-menu-ready", "");
    menuButton.hidden = false;
    menuButton.addEventListener("click", () => {
      setMenuOpen(menuButton.getAttribute("aria-expanded") === "false");
    });
    header.querySelector("nav").addEventListener("click", (event) => {
      if (event.target.closest("a")) setMenuOpen(false);
    });
    header.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && header.hasAttribute("data-menu-open")) {
        setMenuOpen(false);
        menuButton.focus();
      }
    });
  }

  const form = document.getElementById("terminal-form");
  if (!form) return;

  const input = document.getElementById("terminal-input");
  const log = document.getElementById("terminal-log");
  const screen = document.getElementById("terminal-console");
  const clearButton = document.getElementById("terminal-clear");
  const promptHead = form.querySelector(".prompt-head");
  const promptSign = form.querySelector(".prompt-sign");
  const history = [];
  let historyPosition = 0;
  let currentDraft = "";

  const sections = new Map([
    ["about", "About Mopedi"],
    ["projects", "Projects"],
    ["blog", "Blog"],
    ["contact", "Contact"],
  ]);
  const commands = new Map([
    ["whoami", "Read a short bio"],
    ["about", "Read a short bio"],
    ["projects", "List project pages"],
    ["blog", "List articles"],
    ["contact", "Find Mopedi on GitHub and LinkedIn"],
    ["ls", "List portfolio sections"],
    ["open <section>", "Jump to about, projects, blog, or contact"],
    ["history", "Show your recent commands"],
    ["clear", "Clear the terminal display"],
    ["help", "Show available commands"],
  ]);

  function paragraph(container, message) {
    const line = document.createElement("p");
    line.textContent = message;
    container.append(line);
  }

  function makeList(container, items) {
    const list = document.createElement("ul");
    for (const { label, href } of items) {
      const item = document.createElement("li");
      if (href) {
        const link = document.createElement("a");
        link.textContent = label;
        link.href = href;
        item.append(link);
      } else {
        item.textContent = label;
      }
      list.append(item);
    }
    container.append(list);
  }

  function makeLinkList(container, selector) {
    const links = Array.from(document.querySelectorAll(selector), (link) => ({
      label: (link.querySelector("h3") ?? link).textContent.trim(),
      href: link.href,
    }));
    makeList(container, links);
  }

  function jumpTo(section) {
    const target = document.getElementById(section);
    const heading = target.querySelector("h2");
    if (location.hash === "#" + section) {
      target.scrollIntoView();
    } else {
      location.hash = section;
    }
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  function run(raw) {
    const entered = raw.trim();
    if (!entered) return;

    history.push(entered);
    if (history.length > 40) history.shift();
    historyPosition = history.length;
    currentDraft = "";
    input.value = "";

    const [command, argument, extra] = entered.toLowerCase().split(/\s+/);
    if (command === "clear" && !argument) {
      log.replaceChildren();
      screen.scrollTop = 0;
      return;
    }

    const entry = document.createElement("div");
    entry.className = "log-entry";
    const prompt = document.createElement("div");
    const echo = document.createElement("p");
    echo.append(promptSign.cloneNode(true), " " + entered);
    prompt.append(promptHead.cloneNode(true), echo);

    const output = document.createElement("div");
    output.className = "log-output";

    switch (command) {
      case "help":
        makeList(output, Array.from(commands, ([name, description]) => ({
          label: name + " — " + description,
        })));
        break;
      case "whoami":
      case "about":
        paragraph(output, "Mo AKA snipxs");
        makeList(output, [{ label: "About Mopedi", href: "#about" }]);
        break;
      case "projects":
        makeLinkList(output, "#projects .project-link");
        break;
      case "blog":
        makeLinkList(output, "#blog .blog-link");
        break;
      case "contact":
        makeLinkList(output, "#contact .contact-actions a");
        break;
      case "ls":
        makeList(output, Array.from(sections, ([id, label]) => ({ label, href: "#" + id })));
        break;
      case "history":
        makeList(output, history.slice(-10).map((label) => ({ label })));
        break;
      case "open":
        if (sections.has(argument) && !extra) {
          paragraph(output, "Opening " + sections.get(argument) + ".");
        } else {
          paragraph(output, "Usage: open <about | projects | blog | contact>");
        }
        break;
      default:
        paragraph(output, "Command not found. Type help for available commands.");
    }

    entry.append(prompt, output);
    log.append(entry);
    while (log.children.length > 30) log.firstElementChild.remove();
    screen.scrollTop = screen.scrollHeight;
    if (command === "open" && sections.has(argument) && !extra) jumpTo(argument);
  }

  function focusPrompt() {
    input.focus({ preventScroll: true });
    screen.scrollTop = screen.scrollHeight;
  }

  input.disabled = false;
  clearButton.hidden = false;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    run(input.value);
  });

  screen.addEventListener("click", (event) => {
    if (event.target.closest("a, button, input, label") || window.getSelection()?.toString()) return;
    focusPrompt();
  });

  clearButton.addEventListener("click", () => {
    run("clear");
    focusPrompt();
  });

  input.addEventListener("keydown", (event) => {
    if (!history.length || !["ArrowUp", "ArrowDown"].includes(event.key)) return;

    event.preventDefault();
    if (historyPosition === history.length) currentDraft = input.value;
    const direction = event.key === "ArrowUp" ? -1 : 1;
    historyPosition = Math.max(0, Math.min(history.length, historyPosition + direction));
    input.value = history[historyPosition] ?? currentDraft;
    input.setSelectionRange(input.value.length, input.value.length);
  });

  document.querySelector(".terminal-link")?.addEventListener("click", (event) => {
    if (event.detail === 0 || matchMedia("(pointer: fine)").matches) {
      requestAnimationFrame(focusPrompt);
    }
  });
})();
