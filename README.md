# BigQuery Release Pulse 📡

A web dashboard built with Python Flask and plain vanilla HTML, CSS, and JavaScript that syncs with the official Google Cloud BigQuery release notes XML feed, parses the contents, and decomposes them into categorized updates that you can read, filter, search, and tweet about.

## ✨ Features

*   **Granular Update Decomposition**: Automatically splits Google's daily consolidated release summaries into discrete update blocks categorized by type (*Feature, Issue, Changed, Deprecated*).
*   **Space-Tech Visuals**: High-fidelity dark user interface with dynamic backdrop filters (glassmorphism), drifting ambient background glowing blobs, custom scrollbars, and micro-animations.
*   **Live Metrics & Statistics**: Interactive count-up panels displaying features added, changes, issues, and total updates.
*   **Search & Multi-filtering**: Real-time client-side search indexing that works across update types, date values, and text keywords.
*   **X/Twitter Composer Drawer**:
    *   **Twitter URL Mocking**: Emulates Twitter's `t.co` URL wrapper (counting all links as exactly 23 characters) for 100% accurate character limit tracking.
    *   **Circular SVG Progress Indicator**: An SVG circle that dynamically updates color (blue/orange/red) based on text length.
    *   **Style Presets**: Toggle between *Pro* (Standard), *Hype* (emoji-rich), and *Micro* (compact) tweet layouts.
    *   **Live Social Preview**: Shows a mock rendering of what the tweet will look like on X.

---

## 📂 Project Structure

*   **[app.py](file:///Users/ankithv/Documents/agy-cli-projects/app.py)**: The Python Flask backend. Handles HTTP network routing, SSL certificate fallbacks, RSS parser streams, and BeautifulSoup DOM tag splitting.
*   **[templates/index.html](file:///Users/ankithv/Documents/agy-cli-projects/templates/index.html)**: The dashboard page structure, search boxes, filters, timeline listing, side navigation, and composer drawer.
*   **[static/css/styles.css](file:///Users/ankithv/Documents/agy-cli-projects/static/css/styles.css)**: Custom stylesheet. Defines styling variables, animations, scrollbars, timeline nodes, and responsive breakpoints.
*   **[static/js/app.js](file:///Users/ankithv/Documents/agy-cli-projects/static/js/app.js)**: Orchestrates API polling, filter handlers, character counts, progress circle animations, and share triggers.
*   **[.gitignore](file:///Users/ankithv/Documents/agy-cli-projects/.gitignore)**: Standard file exclusions for local Python caching, virtual environments, and system logs.

---

## 🚀 Getting Started

### Prerequisites

*   Python 3.x
*   pip (Python package manager)

### Installation

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/arcotankith-blip/Ankith-event-talks-app.git
    cd Ankith-event-talks-app
    ```

2.  **Create and activate a virtual environment**:
    ```bash
    python3 -m venv .venv
    source .venv/bin/activate  # On Windows: .venv\Scripts\activate
    ```

3.  **Install dependencies**:
    ```bash
    pip install flask requests feedparser beautifulsoup4
    ```

### Running the App

1.  Start the Flask server:
    ```bash
    python app.py
    ```

2.  Open your browser and navigate to:
    👉 **[http://127.0.0.1:5001](http://127.0.0.1:5001)**

---

## 🔌 API Endpoints

### `GET /api/feed`

Fetches and decomposes the release notes feed. 

**Sample JSON Response**:
```json
{
  "status": "success",
  "feed_title": "BigQuery - Release notes",
  "feed_link": "https://cloud.google.com/bigquery/docs/release-notes",
  "last_updated": "2026-06-15T00:00:00-07:00",
  "updates": [
    {
      "id": "tag:google.com,2016:bigquery-release-notes:2026-06-15#upd-0",
      "date": "June 15, 2026",
      "iso_date": "2026-06-15T00:00:00-07:00",
      "type": "Feature",
      "content": "<p>Use Gemini Cloud Assist to analyze your SQL queries...</p>",
      "text": "Use Gemini Cloud Assist to analyze your SQL queries...",
      "link": "https://cloud.google.com/bigquery/docs/release-notes"
    }
  ]
}
```
