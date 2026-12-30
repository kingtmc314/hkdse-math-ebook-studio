#!/bin/bash
cd "$(dirname "$0")"
PORT=3888
echo "Starting HKDSE Math E-Book Studio on http://127.0.0.1:${PORT} ..."
(sleep 1 && open "http://127.0.0.1:${PORT}") &
node server.js
