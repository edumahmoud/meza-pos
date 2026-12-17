<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="csrf-token" content="{{ csrf_token() }}">
  <title>Meeza Pos | نظام المبيعات المحترف</title>
  @viteReactRefresh
  @vite(['resources/css/app.css','resources/js/index.tsx'])
</head>
<body class="bg-slate-50 text-slate-900">
<div id="root"></div><div id="meeza-print-output"></div><div id="barcode-print-area"></div>
</body>
</html>
