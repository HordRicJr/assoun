# Fix pour le système de routing

## Problème
Le clic sur les packages n'affiche pas les détails car `showDetailsPage()` et `showSearchPage()` détruisent et recréent le DOM avec `innerHTML`, ce qui perturbe le flux.

## Solution
Utiliser un système de containers show/hide au lieu de remplacer innerHTML.

## Modifications à apporter dans `src/ui/webview.ts`

### 1. Modifier la structure HTML (lignes 421-448)

**REMPLACER:**
```html
</head>
<body>
  <div class="search-container">
    <input 
      type="text" 
      id="searchInput" 
      class="search-box" 
      placeholder="Search for Flutter packages (e.g., http, provider, dio)..."
      autofocus
    >
    <div id="counter" style="display:none; margin-top: 10px; font-size: 12px; color: var(--vscode-descriptionForeground);">
      Affichage de <span id="range-start">0</span>-<span id="range-end">0</span> sur <span id="total">0</span>+ packages
    </div>
  </div>
  
  <div id="results"></div>
  
  <div id="loading-indicator" class="loading-indicator hidden">
    <div class="spinner"></div>
    <div class="loading-text">Chargement de plus de packages...</div>
  </div>
  
  <div id="sentinel" style="height: 1px;"></div>
  
  <div id="end-message" class="end-message hidden">
    ✓ Tous les packages ont été chargés
  </div>
  
  <script>
```

**PAR:**
```html
</head>
<body>
  <!-- Search View -->
  <div id="search-view" style="display: block;">
    <div class="search-container">
      <input 
        type="text" 
        id="searchInput" 
        class="search-box" 
        placeholder="Search for Flutter packages (e.g., http, provider, dio)..."
        autofocus
      >
      <div id="counter" style="display:none; margin-top: 10px; font-size: 12px; color: var(--vscode-descriptionForeground);">
        Affichage de <span id="range-start">0</span>-<span id="range-end">0</span> sur <span id="total">0</span>+ packages
      </div>
    </div>
    
    <div id="results"></div>
    
    <div id="loading-indicator" class="loading-indicator hidden">
      <div class="spinner"></div>
      <div class="loading-text">Chargement de plus de packages...</div>
    </div>
    
    <div id="sentinel" style="height: 1px;"></div>
    
    <div id="end-message" class="end-message hidden">
      ✓ Tous les packages ont été chargés
    </div>
  </div>
  
  <!-- Details View -->
  <div id="details-view" style="display: none;">
    <div id="details-content"></div>
  </div>
  
  <script>
```

### 2. Modifier showDetailsPage() (lignes 710-845)

**REMPLACER la ligne:**
```javascript
const mainContent = document.querySelector('body');
```

**PAR:**
```javascript
// Switch views
document.getElementById('search-view').style.display = 'none';
document.getElementById('details-view').style.display = 'block';

const detailsContent = document.getElementById('details-content');
```

**ET REMPLACER la ligne:**
```javascript
mainContent.innerHTML = \`
```

**PAR:**
```javascript
detailsContent.innerHTML = \`
```

**ET AJOUTER avant la fin de la fonction (avant le }):**
```javascript
// Scroll to top
window.scrollTo(0, 0);
```

### 3. Remplacer complètement showSearchPage() (lignes 856-911)

**REMPLACER TOUT LE CONTENU DE LA FONCTION PAR:**
```javascript
function showSearchPage() {
  console.log('[WEBVIEW] Switching to search view');
  
  // Hide details view, show search view
  document.getElementById('details-view').style.display = 'none';
  document.getElementById('search-view').style.display = 'block';
  
  // Clear details content to free memory
  document.getElementById('details-content').innerHTML = '';
  
  // Scroll to top
  window.scrollTo(0, 0);
}
```

## Résultat attendu

✅ Navigation fluide entre recherche et détails
✅ Pas de destruction du DOM
✅ Les event listeners restent attachés
✅ L'état de recherche est préservé
✅ Le clic sur les packages affiche bien les détails
