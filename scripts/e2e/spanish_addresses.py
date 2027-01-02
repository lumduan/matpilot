#!/usr/bin/env python3
"""End-to-end check of the addresses in Spanish (ADR 0061: /es, /es/learn, …): what it checks is in thai_addresses.py.

Usage: spanish_addresses.py http://127.0.0.1:3399   (CHROME names the browser; E2E_SHOTS a folder)
       spanish_addresses.py http://127.0.0.1:3399 --first-view   (only how soon a reader sees Spanish)
"""
import thai_addresses

if __name__ == "__main__":
    thai_addresses.main("es")
