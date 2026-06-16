import os
import requests
import feedparser
from flask import Flask, jsonify, render_template
from bs4 import BeautifulSoup
import urllib.parse

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def clean_html_content(soup_nodes):
    """Converts list of soup nodes to string, formatting links properly."""
    html_parts = []
    for node in soup_nodes:
        if node.name == 'a':
            # Ensure links open in a new tab
            node['target'] = '_blank'
            node['rel'] = 'noopener noreferrer'
        html_parts.append(str(node))
    return "".join(html_parts).strip()

def parse_release_notes():
    try:
        # Fetch the XML using requests (handling certificate issues that standard urllib has on macOS)
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        # Parse XML feed using feedparser
        feed_data = feedparser.parse(response.text)
        
        updates_list = []
        
        # Track feed general info
        feed_title = feed_data.feed.get("title", "BigQuery - Release notes")
        feed_link = feed_data.feed.get("link", "https://cloud.google.com/bigquery/docs/release-notes")
        feed_updated = feed_data.feed.get("updated", "")
        
        for entry in feed_data.entries:
            entry_id = entry.get("id", "")
            date_str = entry.get("title", "") # E.g., "June 15, 2026"
            iso_date = entry.get("updated", entry.get("published", ""))
            entry_link = entry.get("link", feed_link)
            
            # The summary contains the HTML body
            summary_html = entry.get("summary", "")
            if not summary_html:
                continue
                
            soup = BeautifulSoup(summary_html, "html.parser")
            
            # We want to split the summary by <h3> elements
            current_type = "General"
            current_elements = []
            update_idx = 0
            
            # Helper function to flush accumulated elements to an update object
            def add_update(utype, elements, idx):
                content_html = clean_html_content(elements)
                if not content_html:
                    return None
                
                # Get clean text for Tweeting
                clean_text = BeautifulSoup(content_html, "html.parser").get_text().strip()
                # Remove extra spaces
                clean_text = " ".join(clean_text.split())
                
                # Create a unique ID for this specific update item
                upd_id = f"{entry_id}#upd-{idx}"
                
                return {
                    "id": upd_id,
                    "date": date_str,
                    "iso_date": iso_date,
                    "type": utype,
                    "content": content_html,
                    "text": clean_text,
                    "link": entry_link
                }
            
            # Iterate through children
            for child in soup.contents:
                if child.name == 'h3':
                    # If we have accumulated elements, save them under the previous header
                    if current_elements:
                        upd = add_update(current_type, current_elements, update_idx)
                        if upd:
                            updates_list.append(upd)
                            update_idx += 1
                    # Update active header type
                    current_type = child.get_text().strip()
                    current_elements = []
                else:
                    # Filter out empty string elements at root level if they are just whitespace
                    current_elements.append(child)
            
            # Add the last remaining update
            if current_elements:
                upd = add_update(current_type, current_elements, update_idx)
                if upd:
                    updates_list.append(upd)
                    
        return {
            "status": "success",
            "feed_title": feed_title,
            "feed_link": feed_link,
            "last_updated": feed_updated,
            "updates": updates_list
        }
        
    except requests.exceptions.RequestException as e:
        return {
            "status": "error",
            "message": f"Network error fetching feed: {str(e)}"
        }
    except Exception as e:
        return {
            "status": "error",
            "message": f"Parsing error: {str(e)}"
        }

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/feed")
def get_feed():
    data = parse_release_notes()
    return jsonify(data)

if __name__ == "__main__":
    app.run(debug=True, port=5001)
