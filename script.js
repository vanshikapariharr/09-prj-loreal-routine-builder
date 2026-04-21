const categoryFilter = document.getElementById("categoryFilter");
const productsContainer = document.getElementById("productsContainer");
const selectedProductsList = document.getElementById("selectedProductsList");
const generateRoutineBtn = document.getElementById("generateRoutine");
const chatForm = document.getElementById("chatForm");
const chatWindow = document.getElementById("chatWindow");
const userInput = document.getElementById("userInput");

const STORAGE_KEY_PRODUCTS = "loreal-selected-products";
const STORAGE_KEY_CHAT = "loreal-chat-history";

const WORKER_URL = "https://lorealai.vpariha1-6f0.workers.dev/";

let allProducts = [];
let selectedProducts = loadJSON(STORAGE_KEY_PRODUCTS, []);
let chatHistory = loadJSON(STORAGE_KEY_CHAT, []);
let currentCategory = "";
let currentQuery = "";

const searchInput = ensureSearchInput();
const clearSelectionsBtn = ensureClearButton();

productsContainer.innerHTML = `
  <div class="placeholder-message">Loading products...</div>
`;

init();

async function init() {
  try {
    allProducts = await loadProducts();
    renderVisibleProducts();
    renderSelectedProducts();
    renderChatHistory();
  } catch (error) {
    console.error(error);
    productsContainer.innerHTML = `
      <div class="placeholder-message">Could not load products right now.</div>
    `;
  }
}

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

async function loadProducts() {
  const response = await fetch("products.json");
  if (!response.ok) throw new Error("Failed to load products.json");
  const data = await response.json();
  return data.products || [];
}

function ensureSearchInput() {
  let existing = document.getElementById("productSearch");
  if (existing) return existing;

  const wrapper = document.querySelector(".search-section");
  if (!wrapper) return null;

  const input = document.createElement("input");
  input.id = "productSearch";
  input.type = "text";
  input.placeholder = "Search products...";
  input.autocomplete = "off";
  input.className = "product-search";

  wrapper.appendChild(input);

  input.addEventListener("input", (e) => {
    currentQuery = e.target.value.trim().toLowerCase();
    renderVisibleProducts();
  });

  return input;
}

function ensureClearButton() {
  let existing = document.getElementById("clearSelectionsBtn");
  if (existing) return existing;

  const selectedSection = document.querySelector(".selected-products");
  if (!selectedSection) return null;

  const button = document.createElement("button");
  button.id = "clearSelectionsBtn";
  button.type = "button";
  button.className = "generate-btn clear-btn";
  button.textContent = "Clear Selections";

  button.addEventListener("click", clearSelections);
  selectedSection.appendChild(button);
  return button;
}

function renderVisibleProducts() {
  const visible = getVisibleProducts();

  if (!visible.length) {
    productsContainer.innerHTML = `
      <div class="placeholder-message">No products match your filters.</div>
    `;
    return;
  }

  productsContainer.innerHTML = visible
    .map((product) => {
      const isSelected = selectedProducts.some((item) => item.id === product.id);
      return `
        <article
          class="product-card ${isSelected ? "selected" : ""}"
          data-id="${product.id}"
          tabindex="0"
          role="button"
          aria-pressed="${isSelected}"
          aria-label="Toggle selection for ${product.name}"
        >
          <img src="${product.image}" alt="${product.name}" />
          <div class="product-info">
            <h3>${product.name}</h3>
            <p>${product.brand}</p>
            <span class="product-category">${product.category}</span>
          </div>
          <button class="desc-btn" type="button" data-desc-id="${product.id}">
            View description
          </button>
          <div class="product-description hidden" id="desc-${product.id}">
            ${product.description}
          </div>
        </article>
      `;
    })
    .join("");

  wireProductEvents(visible);
}

function getVisibleProducts() {
  return allProducts.filter((product) => {
    const categoryMatch = !currentCategory || product.category === currentCategory;
    const queryMatch =
      !currentQuery ||
      `${product.name} ${product.brand} ${product.category} ${product.description}`
        .toLowerCase()
        .includes(currentQuery);
    return categoryMatch && queryMatch;
  });
}

function wireProductEvents(visibleProducts) {
  document.querySelectorAll(".product-card").forEach((card) => {
    card.addEventListener("click", (event) => {
      if (event.target.closest(".desc-btn")) return;
      const id = Number(card.dataset.id);
      const product =
        visibleProducts.find((item) => item.id === id) ||
        allProducts.find((item) => item.id === id);
      if (product) toggleProductSelection(product);
    });

    card.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      const id = Number(card.dataset.id);
      const product =
        visibleProducts.find((item) => item.id === id) ||
        allProducts.find((item) => item.id === id);
      if (product) toggleProductSelection(product);
    });
  });

  document.querySelectorAll(".desc-btn").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      const id = btn.dataset.descId;
      const desc = document.getElementById(`desc-${id}`);
      if (!desc) return;
      desc.classList.toggle("hidden");
      btn.textContent = desc.classList.contains("hidden")
        ? "View description"
        : "Hide description";
    });
  });
}

function toggleProductSelection(product) {
  const exists = selectedProducts.some((item) => item.id === product.id);
  selectedProducts = exists
    ? selectedProducts.filter((item) => item.id !== product.id)
    : [...selectedProducts, product];
  saveJSON(STORAGE_KEY_PRODUCTS, selectedProducts);
  renderVisibleProducts();
  renderSelectedProducts();
}

function renderSelectedProducts() {
  if (!selectedProducts.length) {
    selectedProductsList.innerHTML = `<p class="empty-state">No products selected yet.</p>`;
    return;
  }

  selectedProductsList.innerHTML = selectedProducts
    .map(
      (product) => `
        <div class="selected-pill">
          <span>${product.brand} — ${product.name}</span>
          <button
            type="button"
            class="remove-selected"
            data-remove-id="${product.id}"
            aria-label="Remove ${product.name}"
          >×</button>
        </div>
      `
    )
    .join("");

  document.querySelectorAll(".remove-selected").forEach((button) => {
    button.addEventListener("click", () => {
      const id = Number(button.dataset.removeId);
      selectedProducts = selectedProducts.filter((item) => item.id !== id);
      saveJSON(STORAGE_KEY_PRODUCTS, selectedProducts);
      renderVisibleProducts();
      renderSelectedProducts();
    });
  });
}

function clearSelections() {
  selectedProducts = [];
  saveJSON(STORAGE_KEY_PRODUCTS, selectedProducts);
  renderVisibleProducts();
  renderSelectedProducts();
}

function renderChatHistory() {
  chatWindow.innerHTML = "";
  if (!chatHistory.length) {
    appendBubble(
      "assistant",
      "Hi! Select some products and I'll build a personalized routine for you.",
      false
    );
    return;
  }
  chatHistory.forEach((message) => {
    appendBubble(message.role, message.content, false);
  });
}

function appendBubble(role, content, save = true) {
  const bubble = document.createElement("div");
  bubble.className = `message ${role}`;
  bubble.textContent = content;
  chatWindow.appendChild(bubble);
  chatWindow.scrollTop = chatWindow.scrollHeight;
  if (save) {
    chatHistory.push({ role, content });
    saveJSON(STORAGE_KEY_CHAT, chatHistory);
  }
}

function setLoadingMessage(text) {
  const loading = document.createElement("div");
  loading.className = "message assistant loading";
  loading.textContent = text;
  chatWindow.appendChild(loading);
  chatWindow.scrollTop = chatWindow.scrollHeight;
  return loading;
}

categoryFilter.addEventListener("change", () => {
  currentCategory = categoryFilter.value || "";
  renderVisibleProducts();
});

generateRoutineBtn.addEventListener("click", async () => {
  if (!selectedProducts.length) {
    appendBubble("assistant", "Please select at least one product first.");
    return;
  }

  generateRoutineBtn.disabled = true;
  const loading = setLoadingMessage("Building your routine...");

  try {
    const response = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "generate_routine",
        selectedProducts,
        chatHistory,
      }),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error || "Routine request failed");

    const reply = data?.reply || "Here is your routine.";
    loading.remove();
    appendBubble("assistant", reply);
  } catch (error) {
    console.error(error);
    loading.remove();
    appendBubble("assistant", "Sorry, something went wrong while generating your routine.");
  } finally {
    generateRoutineBtn.disabled = false;
  }
});

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const message = userInput.value.trim();
  if (!message) return;

  const historySnapshot = [...chatHistory];
  appendBubble("user", message);
  userInput.value = "";

  const loading = setLoadingMessage("Thinking...");

  try {
    const response = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "chat",
        message,
        selectedProducts,
        chatHistory: historySnapshot,
      }),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error || "Chat request failed");

    const reply = data?.reply || "I'm here to help.";
    loading.remove();
    appendBubble("assistant", reply);
  } catch (error) {
    console.error(error);
    loading.remove();
    appendBubble("assistant", "Sorry, I couldn't answer that right now.");
  }
});