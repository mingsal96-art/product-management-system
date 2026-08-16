$files = "dashboard.html", "products.html", "product-detail.html", "product-form.html", "categories.html", "category-detail.html", "category-form.html", "settings.html"

foreach ($file in $files) {
    $path = "d:\DOCUMENT\WEB-DESIGN\Product_System_project\product-management-system\$file"
    if (!(Test-Path $path)) { continue }

    $content = Get-Content $path -Raw -Encoding UTF8

    # Inject session.js if not present
    if ($content -notmatch '<script src="js/session\.js"></script>') {
        $content = $content -replace '<script src="js/auth\.js"></script>', "<script src=`"js/auth.js`"></script>`r`n    <script src=`"js/session.js`"></script>"
    }

    # Replace inline script
    $regex = '(?s)<script>\s*if \(!Auth\.checkAuth\(\)\).*?</script>'
    
    $initCall = ""
    switch ($file) {
        "dashboard.html" { $initCall = "Dashboard.initializeDashboard();" }
        "products.html" { $initCall = "ProductsPage.initializeProducts();" }
        "product-detail.html" { $initCall = "ProductDetail.init();" }
        "product-form.html" { $initCall = "ProductForm.init();" }
        "categories.html" { $initCall = "CategoriesPage.init();" }
        "category-detail.html" { $initCall = "CategoryDetail.init();" }
        "category-form.html" { $initCall = "CategoryForm.init();" }
        "settings.html" { $initCall = "Settings.init();" }
    }

    if ($initCall -ne "") {
        $replacement = "<script>`r`n        document.addEventListener('DOMContentLoaded', () => {`r`n            Session.init();`r`n            $initCall`r`n        });`r`n    </script>"
        $content = $content -replace $regex, $replacement
    }

    [System.IO.File]::WriteAllText($path, $content, [System.Text.Encoding]::UTF8)
    Write-Host "Updated $file"
}
