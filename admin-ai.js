/**
 * SKF Protected In-Page AI Site Editor
 * Confidential & Password Protected for Steven K. Ferguson LLC
 */

(function() {
  'use strict';

  const DEFAULT_PIN_HASH = 'e1a9cef2b568b9ac6cb0ce0995ec6891e0894703981158bc8edaece8538aa21f'; // "skf2026"
  const STORAGE_KEY = 'skf_persisted_content_v3';

  let undoStack = [];
  let isUnlocked = sessionStorage.getItem('skf_admin_unlocked') === 'true';

  async function sha256(str) {
    const buffer = new TextEncoder().encode(str);
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // Inject Stylesheet link
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'admin-ai.css';
  document.head.appendChild(link);

  // Inject UI Elements
  function injectUI() {
    if (document.getElementById('skf-admin-overlay')) return;

    // Overlay (Password Modal)
    const overlay = document.createElement('div');
    overlay.id = 'skf-admin-overlay';
    overlay.innerHTML = `
      <div class="skf-auth-modal">
        <div class="skf-auth-icon">🔒</div>
        <h3>Admin Access Required</h3>
        <p>This is a protected AI editor for <b>Steven K. Ferguson</b>. Please enter your Admin PIN to continue.</p>
        <input type="password" id="skf-pin-field" class="skf-pin-input" placeholder="••••••" maxlength="16" autocomplete="off" />
        <button id="skf-auth-submit" class="skf-auth-btn">Unlock AI Editor →</button>
        <div id="skf-auth-msg" class="skf-auth-error"></div>
      </div>
    `;
    document.body.appendChild(overlay);

    // AI Drawer
    const drawer = document.createElement('div');
    drawer.id = 'skf-ai-drawer';
    drawer.innerHTML = `
      <div class="skf-drawer-header">
        <div class="skf-drawer-brand">
          <span class="skf-drawer-badge">SKF AI</span>
          <span class="skf-drawer-title">Site Editor <small style="font-size:11px;color:#b7d76a;font-weight:600;margin-left:4px;">(v3.0 Offline)</small></span>
        </div>
        <div class="skf-drawer-actions">
          <button id="skf-btn-settings" class="skf-icon-btn" title="Settings">⚙️</button>
          <button id="skf-btn-close" class="skf-icon-btn" title="Close">✕</button>
        </div>
      </div>

      <div class="skf-drawer-body">
        <!-- Settings Pane -->
        <div id="skf-settings-pane" class="skf-settings-pane">
          <div>
            <label class="skf-field-label">Admin Security PIN</label>
            <input type="password" id="skf-new-pin" class="skf-input-sm" placeholder="New PIN (default: skf2026)" />
          </div>
          <div>
            <label class="skf-field-label">Gemini API Key (Optional)</label>
            <input type="password" id="skf-gemini-key" class="skf-input-sm" placeholder="AIzaSy... (Optional)" />
            <small style="font-size:11px;color:#a3baa9;display:block;margin-top:3px;">
              Get free key: <a href="https://aistudio.google.com/app/apikey" target="_blank" style="color:#b7d76a;text-decoration:underline;">aistudio.google.com</a>
            </small>
          </div>
          <button id="skf-save-settings" class="skf-auth-btn" style="padding:8px 14px;font-size:12.5px;margin-top:4px;">Save Settings ✓</button>
          <button id="skf-reset-content-btn" class="skf-undo-btn" style="width:100%;margin-top:12px;background:rgba(220,53,69,0.18);border-color:#e05260;color:#ffb3b8;padding:7px;display:block;">↺ Reset Site to Original Code</button>
        </div>

        <!-- Quick Chips -->
        <div>
          <div style="font-size:11px;letter-spacing:1px;font-weight:700;color:#b7d76a;margin-bottom:8px;">QUICK PROMPTS</div>
          <div class="skf-chip-row">
            <button class="skf-chip" data-prompt="Header ka button text 'Schedule a Free Call' kar do">✍️ Header Button</button>
            <button class="skf-chip" data-prompt="Starter plan ki pricing $599 kar do">🏷️ Update Pricing</button>
            <button class="skf-chip" data-prompt="Contact number badal kar +1 (515) 555-0199 kar do">📞 Change Phone</button>
            <button class="skf-chip" data-prompt="Forward ki jagah Backward likh do">🔄 Word Replace</button>
          </div>
        </div>

        <!-- Chat History -->
        <div id="skf-chat-history" class="skf-chat-history">
          <div class="skf-bubble ai">
            <b>SKF AI Editor Ready! 🌿 (Standalone Code)</b><br>
            Aap bina kisi API key ya GitHub ke direct Hindi ya English me website badal sakte hain:<br>
            • <i>"Forward ki jagah Backward likh do"</i><br>
            • <i>"Header button badal kar 'Contact Us' kar do"</i><br>
            • <i>"Starter price $599 kar do"</i><br>
            <small style="color:#c5dbc9;display:block;margin-top:4px;">Badlaav hone ke baad neeche <b>Export Updated Code</b> dabayein aur updated file download kar lein!</small>
          </div>
        </div>
      </div>

      <!-- Prompt Input -->
      <div class="skf-prompt-wrap">
        <textarea id="skf-prompt-input" class="skf-textarea" placeholder="Bataiye kya change karna hai? (e.g. Forward ki jagah Backward likh do...)"></textarea>
        <div class="skf-action-bar">
          <button id="skf-undo-btn" class="skf-undo-btn" title="Undo Last Change">↩ Undo</button>
          <button id="skf-send-btn" class="skf-send-btn">Apply Change ✦</button>
        </div>
      </div>

      <!-- Save & Export Strip (Universal save.php + Export) -->
      <div class="skf-save-strip">
        <button id="skf-live-save-btn" class="skf-deploy-btn" style="background:#195b3d;border-color:#2a7e55;font-weight:600;" title="Permanently update index.html on your live domain server">
          🚀 Save to Live Domain
        </button>
        <button id="skf-export-btn" class="skf-download-btn" title="Download updated index.html backup">
          💾 Export HTML
        </button>
      </div>
    `;
    document.body.appendChild(drawer);

    initEvents();
  }

  function initEvents() {
    const overlay = document.getElementById('skf-admin-overlay');
    const drawer = document.getElementById('skf-ai-drawer');
    const pinField = document.getElementById('skf-pin-field');
    const authSubmit = document.getElementById('skf-auth-submit');
    const authMsg = document.getElementById('skf-auth-msg');

    async function handleAuth() {
      const enteredPin = pinField.value.trim();
      if (!enteredPin) {
        authMsg.textContent = 'Please enter your Admin PIN.';
        return;
      }
      const hash = await sha256(enteredPin);
      const savedHash = localStorage.getItem('skf_admin_pin_hash') || DEFAULT_PIN_HASH;

      if (hash === savedHash) {
        isUnlocked = true;
        sessionStorage.setItem('skf_admin_unlocked', 'true');
        sessionStorage.setItem('skf_admin_pin', enteredPin);
        overlay.classList.remove('active');
        drawer.classList.add('open');
        authMsg.textContent = '';
        pinField.value = '';
      } else {
        authMsg.textContent = 'Incorrect PIN. Access Denied.';
        pinField.value = '';
        pinField.focus();
      }
    }

    authSubmit.addEventListener('click', handleAuth);
    pinField.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleAuth();
    });

    document.getElementById('skf-btn-close').addEventListener('click', () => {
      drawer.classList.remove('open');
    });

    const settingsBtn = document.getElementById('skf-btn-settings');
    const settingsPane = document.getElementById('skf-settings-pane');
    settingsBtn.addEventListener('click', () => {
      settingsPane.classList.toggle('show');
      if (settingsPane.classList.contains('show')) {
        document.getElementById('skf-gemini-key').value = localStorage.getItem('skf_gemini_api_key') || '';
      }
    });

    document.getElementById('skf-save-settings').addEventListener('click', async () => {
      const geminiKey = document.getElementById('skf-gemini-key').value.trim();
      const newPin = document.getElementById('skf-new-pin').value.trim();

      if (geminiKey) localStorage.setItem('skf_gemini_api_key', geminiKey);

      if (newPin) {
        if (newPin.length < 4) {
          alert('PIN must be at least 4 characters.');
          return;
        }
        const newHash = await sha256(newPin);
        localStorage.setItem('skf_admin_pin_hash', newHash);
        alert('Admin PIN updated successfully!');
      }

      settingsPane.classList.remove('show');
      addBubble('Settings saved securely! ✓', 'ai');
    });

    document.getElementById('skf-reset-content-btn').addEventListener('click', () => resetOriginalContent());

    document.querySelectorAll('.skf-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.getElementById('skf-prompt-input').value = chip.dataset.prompt;
        document.getElementById('skf-prompt-input').focus();
      });
    });

    const sendBtn = document.getElementById('skf-send-btn');
    const promptInput = document.getElementById('skf-prompt-input');

    sendBtn.addEventListener('click', () => processPrompt());
    promptInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        processPrompt();
      }
    });

    document.getElementById('skf-undo-btn').addEventListener('click', () => {
      if (undoStack.length === 0) {
        alert('No actions to undo.');
        return;
      }
      const last = undoStack.pop();
      last.element.innerHTML = last.previousHTML;
      highlight(last.element);
      addBubble(`Undid change on <b>${last.selector || 'element'}</b>.`, 'ai');
    });

    document.getElementById('skf-live-save-btn').addEventListener('click', () => saveToLiveDomain());
    document.getElementById('skf-export-btn').addEventListener('click', () => exportUpdatedCode());
  }

  function addBubble(text, role) {
    const history = document.getElementById('skf-chat-history');
    const bubble = document.createElement('div');
    bubble.className = `skf-bubble ${role}`;
    bubble.innerHTML = text;
    history.appendChild(bubble);
    history.scrollTop = history.scrollHeight;
  }

  function highlight(el) {
    el.classList.add('skf-highlight-pulse');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => el.classList.remove('skf-highlight-pulse'), 2200);
  }

  // Collect all text nodes recursively across whole page (skipping scripts, styles, drawer, overlay)
  function getAllTextNodes(root) {
    const textNodes = [];
    function recurse(el) {
      if (!el) return;
      if (el.nodeType === Node.TEXT_NODE) {
        if (el.textContent.trim().length > 0) {
          textNodes.push(el);
        }
        return;
      }
      if (el.nodeType === Node.ELEMENT_NODE) {
        const tag = el.tagName.toLowerCase();
        if (tag === 'script' || tag === 'style' || tag === 'noscript') return;
        if (el.id === 'skf-ai-drawer' || el.id === 'skf-admin-overlay') return;
        for (let i = 0; i < el.childNodes.length; i++) {
          recurse(el.childNodes[i]);
        }
      }
    }
    recurse(root);
    return textNodes;
  }

  function smartFindAndReplace(findText, replaceText) {
    const cleanFind = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').trim();
    if (!cleanFind || !replaceText) return 0;

    const regex = new RegExp(cleanFind, 'gi');
    const nodes = getAllTextNodes(document.body);
    let replacedCount = 0;

    nodes.forEach(node => {
      regex.lastIndex = 0;
      if (regex.test(node.textContent)) {
        regex.lastIndex = 0;
        const parent = node.parentElement;
        if (parent) {
          undoStack.push({
            selector: parent.tagName.toLowerCase(),
            element: parent,
            previousHTML: parent.innerHTML
          });

          node.textContent = node.textContent.replace(regex, (matched) => {
            if (matched[0] === matched[0].toUpperCase() && replaceText.length > 0) {
              return replaceText.charAt(0).toUpperCase() + replaceText.slice(1);
            }
            return replaceText;
          });

          highlight(parent);
          replacedCount++;
        }
      }
    });

    if (replacedCount > 0) {
      autoPersistChanges();
    }

    return replacedCount;
  }

  async function processPrompt() {
    const input = document.getElementById('skf-prompt-input');
    const prompt = input.value.trim();
    if (!prompt) return;

    addBubble(prompt, 'user');
    input.value = '';

    const sendBtn = document.getElementById('skf-send-btn');
    sendBtn.disabled = true;
    sendBtn.textContent = 'Processing...';

    const apiKey = localStorage.getItem('skf_gemini_api_key');

    try {
      const handledLocally = executeRuleBasedPrompt(prompt);

      if (!handledLocally) {
        if (apiKey) {
          await executeGeminiPrompt(prompt, apiKey);
        } else {
          addBubble(
            `Koshish ki lekin exact text ya element match nahi hua.<br>Aap aam bolchal me aise bol sakte hain:<br>• <i>"Forward ki jagah Backward likh do"</i><br>• <i>"Header button badal kar 'Contact Us' kar do"</i><br>• <i>"Starter price $599 kar do"</i>`,
            'ai'
          );
        }
      }
    } catch (err) {
      console.error(err);
      addBubble(`⚠️ Error: ${err.message}`, 'ai');
    } finally {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Apply Change ✦';
    }
  }

  function executeRuleBasedPrompt(prompt) {
    const raw = prompt.trim();
    const p = raw.toLowerCase();

    // Clean page and polite prefixes
    let clean = raw.replace(/^(?:home\s*page|services|about|pricing|contact|header|footer|hero|bhai|bro|please)\s*(?:m|me|par|pe|mein|main|pr|ko)?\s+/i, '');
    clean = clean.replace(/^(?:home\s*page|services|about|pricing|contact|header|footer|hero|bhai|bro|please)\s*(?:m|me|par|pe|mein|main|pr|ko)?\s+/i, '').trim();

    // Pattern 1: X ki jagah (pe/par/pr)? Y (likh do/kar do...)
    const m1 = clean.match(/(.+?)\s+(?:ki\s+jagah(?:\s+(?:pe|par|pr))?|k\s+jagah)\s+(.+?)(?:\s+(?:likh|kar|karo|likho|rakh|daal|set|banao|bana)[a-z]*(?:\s+do)?)*$/i);
    if (m1) {
      const findText = m1[1].replace(/['"]/g, '').trim();
      const replaceText = m1[2].replace(/['"]/g, '').replace(/\s+(?:likh|kar|karo|likho|rakh|daal|set|bana)[a-z]*(?:\s+do)?$/i, '').trim();
      const count = smartFindAndReplace(findText, replaceText);
      if (count > 0) {
        addBubble(`✓ <b>"${findText}"</b> ki jagah <b>"${replaceText}"</b> update kar diya! (${count} jagah)`, 'ai');
        return true;
      }
    }

    // Pattern 2: X ko/badal kar/hata kar Y (kar do/likh do)
    const m2 = clean.match(/(.+?)\s+(?:ko|badal\s+kar|badal\s+k|hata\s+kar|hata\s+k)\s+(.+?)(?:\s+(?:likh|kar|karo|likho|rakh|daal|set|banao|bana)[a-z]*(?:\s+do)?)*$/i);
    if (m2) {
      const findText = m2[1].replace(/['"]/g, '').trim();
      const replaceText = m2[2].replace(/['"]/g, '').replace(/\s+(?:likh|kar|karo|likho|rakh|daal|set|bana)[a-z]*(?:\s+do)?$/i, '').trim();
      const count = smartFindAndReplace(findText, replaceText);
      if (count > 0) {
        addBubble(`✓ <b>"${findText}"</b> ko <b>"${replaceText}"</b> kar diya! (${count} jagah)`, 'ai');
        return true;
      }
    }

    // Pattern 3: replace / change / swap X with / to / into Y
    const m3 = clean.match(/(?:replace|change|swap)\s+(.+?)\s+(?:with|to|into)\s+(.+)/i);
    if (m3) {
      const findText = m3[1].replace(/['"]/g, '').trim();
      const replaceText = m3[2].replace(/['"]/g, '').trim();
      const count = smartFindAndReplace(findText, replaceText);
      if (count > 0) {
        addBubble(`✓ Replaced <b>"${findText}"</b> with <b>"${replaceText}"</b>! (${count} jagah)`, 'ai');
        return true;
      }
    }

    let ops = [];

    // Header Button
    if (p.includes('header button') || p.includes('consult button')) {
      const match = raw.match(/['"]([^'"]+)['"]/);
      const text = match ? match[1] : (p.includes('book') ? 'Book a Call →' : 'Contact Us →');
      ops.push({
        selector: '.cta-btn.header-only',
        action: 'replaceText',
        value: text,
        explanation: `Header button text <b>"${text}"</b> update ho gaya.`
      });
    }
    // Pricing
    else if (p.includes('starter') && (p.includes('price') || p.includes('$') || p.includes('pricing'))) {
      const num = raw.match(/\$?\d+/);
      const val = num ? (num[0].startsWith('$') ? num[0] : '$' + num[0]) : '$599';
      ops.push({
        selector: '.price-card:nth-child(1) .price-amt',
        action: 'replaceHTML',
        value: `${val} <span>(one-time)</span>`,
        explanation: `Starter plan ka price <b>${val}</b> update kar diya.`
      });
    }
    else if (p.includes('growth') && (p.includes('price') || p.includes('$') || p.includes('pricing'))) {
      const num = raw.match(/\$?\d+/);
      const val = num ? (num[0].startsWith('$') ? num[0] : '$' + num[0]) : '$1,499';
      ops.push({
        selector: '.price-card.featured .price-amt',
        action: 'replaceHTML',
        value: `${val} <span>(one-time)</span>`,
        explanation: `Growth plan ka price <b>${val}</b> update kar diya.`
      });
    }
    // Phone
    else if (p.includes('phone') || p.includes('contact number') || p.includes('call')) {
      const match = raw.match(/(\+?\d[\d\s\-\(\)]{8,})/);
      const num = match ? match[1] : '+1 (515) 555-0199';
      ops.push({
        selector: '.contact-detail span',
        action: 'replaceText',
        value: num,
        explanation: `Contact phone number <b>${num}</b> update kar diya.`
      });
    }
    // Hero Headline
    else if (p.includes('hero') && (p.includes('headline') || p.includes('title'))) {
      const match = raw.match(/['"]([^'"]+)['"]/);
      const text = match ? match[1] : 'Forward Thinking Solutions for a Stronger Tomorrow';
      ops.push({
        selector: '#page-home .hero h1',
        action: 'replaceText',
        value: text,
        explanation: `Home Hero headline <b>"${text}"</b> set kar di.`
      });
    }

    if (ops.length > 0) {
      applyOperations(ops);
      return true;
    }

    // Pattern 8: Auto-Scanner Fallback (scan words against whole page)
    const allNodes = getAllTextNodes(document.body);
    const pageText = allNodes.map(n => n.textContent).join(' ').toLowerCase();

    const candidateWords = clean.split(/\s+/)
      .map(w => w.replace(/[^a-zA-Z0-9]/g, ''))
      .filter(w => w.length >= 3 && !['badal', 'karo', 'karna', 'likho', 'likhna', 'jagah', 'chahiye', 'kardo', 'likhdo', 'hata', 'hatado', 'kisi', 'kuch', 'hoga'].includes(w.toLowerCase()));

    const foundOnPage = candidateWords.filter(w => {
      const reg = new RegExp('\\b' + w + '\\b', 'i');
      return reg.test(pageText);
    });

    const notOnPage = candidateWords.filter(w => {
      const reg = new RegExp('\\b' + w + '\\b', 'i');
      return !reg.test(pageText);
    });

    if (foundOnPage.length >= 1 && notOnPage.length >= 1) {
      const findWord = foundOnPage[0];
      const replaceWord = notOnPage[0];
      const count = smartFindAndReplace(findWord, replaceWord);
      if (count > 0) {
        addBubble(`✓ <i>(Auto-detected)</i> <b>"${findWord}"</b> ki jagah <b>"${replaceWord}"</b> update kar diya!`, 'ai');
        return true;
      }
    }

    return false;
  }

  async function executeGeminiPrompt(userPrompt, apiKey) {
    const activePage = document.querySelector('.page.active') || document.body;
    const pageHtmlSample = activePage.innerHTML.substring(0, 15000);

    const systemInstruction = `
      You are an expert website HTML/DOM editor for Steven K. Ferguson LLC agricultural consulting.
      You receive user instructions (in Hindi, Hinglish, or English) to modify webpage content or styling.
      Return ONLY a JSON array of operations matching this schema:
      [
        {
          "selector": "valid CSS selector targeting the exact element to change",
          "action": "replaceText" | "replaceHTML" | "setAttribute",
          "attribute": "optional attribute name like src, href",
          "value": "the new text or HTML content",
          "explanation": "short friendly summary in Hinglish/English of what you changed"
        }
      ]
      No markdown code fence, only pure JSON string.
    `;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: systemInstruction },
              { text: `Page context snippet:\n${pageHtmlSample}\n\nUser request:\n${userPrompt}` }
            ]
          }
        ]
      })
    });

    const data = await res.json();
    if (data.error) throw new Error(data.error.message);

    let raw = data.candidates[0].content.parts[0].text.trim();
    raw = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();

    const ops = JSON.parse(raw);
    applyOperations(ops);
  }

  function applyOperations(ops) {
    if (!Array.isArray(ops) || ops.length === 0) {
      addBubble('Koi matching element nahi mila. Thoda aur specific batayein.', 'ai');
      return;
    }

    ops.forEach(op => {
      const el = document.querySelector(op.selector);
      if (el) {
        undoStack.push({
          selector: op.selector,
          element: el,
          previousHTML: el.innerHTML
        });

        if (op.action === 'replaceText') {
          el.textContent = op.value;
        } else if (op.action === 'replaceHTML') {
          el.innerHTML = op.value;
        } else if (op.action === 'setAttribute' && op.attribute) {
          el.setAttribute(op.attribute, op.value);
        }

        highlight(el);
        addBubble(`✓ ${op.explanation || `Updated ${op.selector}`}`, 'ai');
      } else {
        addBubble(`⚠️ Element nahi mila: <code>${op.selector}</code>`, 'ai');
      }
    });

    autoPersistChanges();
  }

  // Generate clean HTML (without editor drawer or temporary overlays)
  function getCleanHTML() {
    const overlay = document.getElementById('skf-admin-overlay');
    const drawer = document.getElementById('skf-ai-drawer');

    if (overlay) overlay.remove();
    if (drawer) drawer.remove();

    document.querySelectorAll('.skf-highlight-pulse').forEach(el => el.classList.remove('skf-highlight-pulse'));

    const cleanHtml = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;

    // Restore editor drawer
    injectUI();
    const newDrawer = document.getElementById('skf-ai-drawer');
    if (newDrawer) newDrawer.classList.add('open');

    return cleanHtml;
  }

  // Auto-persist changes in browser storage for this domain
  function autoPersistChanges() {
    try {
      const cleanHtml = getCleanHTML();
      localStorage.setItem(STORAGE_KEY, cleanHtml);
    } catch (e) {
      console.warn('LocalStorage save warning:', e);
    }
  }

  // Save directly to live domain using universal save.php
  async function saveToLiveDomain() {
    const liveBtn = document.getElementById('skf-live-save-btn');
    liveBtn.disabled = true;
    liveBtn.textContent = 'Saving to Server...';

    const cleanHtml = getCleanHTML();
    const pin = sessionStorage.getItem('skf_admin_pin') || prompt('Please confirm your Admin PIN:') || '';

    try {
      const res = await fetch('save.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          pin: pin,
          html: cleanHtml
        })
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data && data.success) {
        autoPersistChanges();
        addBubble('🚀 <b>Live Domain updated successfully!</b><br>Server par <code>index.html</code> update ho chuki hai. Ab duniya me sabhi visitors ko naya content live dikhega!', 'ai');
        alert('Live domain updated successfully! All visitors will now see the new content.');
      } else {
        const errMsg = data && data.error ? data.error : `HTTP ${res.status}`;
        console.warn('save.php notice:', errMsg);

        if (res.status === 404 || res.status === 405 || !data) {
          addBubble(`ℹ️ <b>Notice:</b> save.php live hosting server par directly save karega. Local backup ke liye updated <b>index.html</b> download kar diya gaya hai.`, 'ai');
          exportUpdatedCode();
        } else {
          alert(`Save Failed: ${errMsg}`);
          addBubble(`⚠️ Save Error: ${errMsg}`, 'ai');
        }
      }
    } catch (err) {
      console.warn('Fetch save.php error:', err);
      addBubble(`ℹ️ <b>Backup Export:</b> Live save failed (${err.message}). Updated <b>index.html</b> download kar diya gaya hai.`, 'ai');
      exportUpdatedCode();
    } finally {
      liveBtn.disabled = false;
      liveBtn.textContent = '🚀 Save to Live Domain';
    }
  }

  // Export 100% clean updated index.html with changes permanently written into code
  function exportUpdatedCode() {
    const cleanHtml = getCleanHTML();
    const blob = new Blob([cleanHtml], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'index.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);

    autoPersistChanges();
    addBubble('💾 <b>Updated index.html download ho gaya!</b><br>Saare changes code me permanently likh diye gaye hain. Is file ko apne project folder me replace kar dein ya kisi ko bhi bhej dein!', 'ai');
  }

  // Copy clean HTML directly to clipboard
  async function copyCleanHTML() {
    const cleanHtml = getCleanHTML();
    try {
      await navigator.clipboard.writeText(cleanHtml);
      addBubble('📋 <b>Clean HTML code clipboard me copy ho gaya!</b><br>Aap ise kisi bhi code editor me paste kar sakte hain.', 'ai');
      alert('Clean HTML code copied to clipboard!');
    } catch (err) {
      exportUpdatedCode();
    }
  }

  // Reset to original code
  function resetOriginalContent() {
    if (confirm('Kya aap site ko original code par reset karna chahte hain?')) {
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    }
  }

  function initTriggers() {
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        openAdmin();
      }
    });

    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('admin') === 'true' || urlParams.get('editor') === 'true') {
      openAdmin();
    }

    const footerBottom = document.querySelector('.foot-bottom');
    if (footerBottom) {
      let clickCount = 0;
      let clickTimer = null;
      footerBottom.addEventListener('click', () => {
        clickCount++;
        clearTimeout(clickTimer);
        clickTimer = setTimeout(() => { clickCount = 0; }, 600);
        if (clickCount >= 3) {
          clickCount = 0;
          openAdmin();
        }
      });
    }
  }

  function openAdmin() {
    injectUI();
    const overlay = document.getElementById('skf-admin-overlay');
    const drawer = document.getElementById('skf-ai-drawer');

    if (isUnlocked) {
      drawer.classList.add('open');
    } else {
      overlay.classList.add('active');
      document.getElementById('skf-pin-field').focus();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTriggers);
  } else {
    initTriggers();
  }

})();
