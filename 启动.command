#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "还差 Node.js（18 或更新版本）。装好后再双击本文件。"
  echo "下载：https://nodejs.org"
  open "https://nodejs.org"
  read -n 1 -s -r -p "按任意键退出"
  exit 1
fi
node server/index.js
