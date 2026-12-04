param(
    [string]$BaseUrl = "http://localhost:5173/api"
)

$ErrorActionPreference = "Stop"

function Assert-Equal {
    param(
        [object]$Actual,
        [object]$Expected,
        [string]$Message
    )
    if ($Actual -ne $Expected) {
        throw "ASSERTION FAILED: $Message (Expected: $Expected, Actual: $Actual)"
    }
}

function Invoke-Api {
    param(
        [string]$Method,
        [string]$Path,
        [string]$Token = "",
        [object]$Body = $null
    )
    $headers = @{ "Content-Type" = "application/json; charset=utf-8" }
    if ($Token) { $headers["Authorization"] = "Bearer $Token" }
    $uri = "$BaseUrl$Path"
    $jsonBody = if ($null -ne $Body) { ($Body | ConvertTo-Json -Depth 5) } else { $null }
    try {
        $resp = Invoke-WebRequest -Method $Method -Uri $uri -Headers $headers -Body $jsonBody -UseBasicParsing
        $utf8 = [System.Text.Encoding]::UTF8.GetString($resp.RawContentStream.ToArray())
        $parsed = if ($utf8) { $utf8 | ConvertFrom-Json } else { $null }
        return @{ Status = [int]$resp.StatusCode; Data = $parsed }
    } catch {
        if ($null -eq $_.Exception.Response) {
            throw "HTTP request failed ($Method $uri): $($_.Exception.Message)"
        }
        $status = [int]$_.Exception.Response.StatusCode
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream(), [System.Text.Encoding]::UTF8)
        $errBody = $reader.ReadToEnd()
        return @{ Status = $status; Data = $errBody }
    }
}

$suffix = Get-Random -Minimum 10000 -Maximum 99999
$emailA = "qa_usera_$suffix@finanz.app"
$emailB = "qa_userb_$suffix@finanz.app"
$pass = "QaSyntheticPass2026!"

Write-Output "=== PF-001: REGISTRO Y DEC-05-001 COP ==="
$regA = Invoke-Api -Method "POST" -Path "/auth/register" -Body @{ fullName = "QA User A"; email = $emailA; password = $pass; currency = "COP" }
$regB = Invoke-Api -Method "POST" -Path "/auth/register" -Body @{ fullName = "QA User B"; email = $emailB; password = $pass }
$regUsd = Invoke-Api -Method "POST" -Path "/auth/register" -Body @{ fullName = "QA USD"; email = "usd_$suffix@finanz.app"; password = $pass; currency = "USD" }
$regEur = Invoke-Api -Method "POST" -Path "/auth/register" -Body @{ fullName = "QA EUR"; email = "eur_$suffix@finanz.app"; password = $pass; currency = "EUR" }
Assert-Equal $regA.Status 201 "Register User A (COP)"
Assert-Equal $regB.Status 201 "Register User B (default COP)"
Assert-Equal $regUsd.Status 400 "Reject Register USD"
Assert-Equal $regEur.Status 400 "Reject Register EUR"
Assert-Equal $regA.Data.user.role "USER" "User A role"
Assert-Equal $regA.Data.user.currency "COP" "User A default currency"
$tokenA = $regA.Data.token
$tokenB = $regB.Data.token

$profCop = Invoke-Api -Method "PUT" -Path "/users/me" -Token $tokenA -Body @{ fullName = "QA User A"; currency = "COP" }
$profUsd = Invoke-Api -Method "PUT" -Path "/users/me" -Token $tokenA -Body @{ fullName = "QA User A"; currency = "USD" }
$profEur = Invoke-Api -Method "PUT" -Path "/users/me" -Token $tokenA -Body @{ fullName = "QA User A"; currency = "EUR" }
Assert-Equal $profCop.Status 200 "Profile update COP"
Assert-Equal $profUsd.Status 400 "Reject Profile update USD"
Assert-Equal $profEur.Status 400 "Reject Profile update EUR"

Write-Output "=== PF-002: AUTENTICACION Y REVOCACION JWT (SEC-06-001) ==="
$badLogin = Invoke-Api -Method "POST" -Path "/auth/login" -Body @{ email = $emailA; password = "WrongPassword1!" }
$goodLogin = Invoke-Api -Method "POST" -Path "/auth/login" -Body @{ email = $emailA; password = $pass }
$tokenA2 = $goodLogin.Data.token
$meRes = Invoke-Api -Method "GET" -Path "/auth/me" -Token $tokenA
$unauthRes = Invoke-Api -Method "GET" -Path "/transactions"
$badJwtRes = Invoke-Api -Method "GET" -Path "/transactions" -Token "invalid.jwt.token"
$logoutRes = Invoke-Api -Method "POST" -Path "/auth/logout" -Token $tokenA
$revokedMeRes = Invoke-Api -Method "GET" -Path "/auth/me" -Token $tokenA
$otherSessionMeRes = Invoke-Api -Method "GET" -Path "/auth/me" -Token $tokenA2
Assert-Equal $badLogin.Status 401 "Bad login rejected"
Assert-Equal $goodLogin.Status 200 "Valid login"
Assert-Equal $meRes.Status 200 "/auth/me"
Assert-Equal $unauthRes.Status 401 "Unauthenticated /transactions"
Assert-Equal $badJwtRes.Status 401 "Invalid JWT /transactions"
Assert-Equal $logoutRes.Status 200 "Logout"
Assert-Equal $revokedMeRes.Status 401 "Revoked JWT rejected after logout"
Assert-Equal $otherSessionMeRes.Status 200 "Independent session remains active"
$tokenA = $tokenA2

Write-Output "=== PF-003: CATEGORIAS ==="
$cats = Invoke-Api -Method "GET" -Path "/categories" -Token $tokenA
Assert-Equal $cats.Status 200 "List categories"
$foodCat = $cats.Data | Where-Object { $_.type -eq "EXPENSE" -and $_.name -like "Alimentaci*" } | Select-Object -First 1
$incomeCat = $cats.Data | Where-Object { $_.type -eq "INCOME" } | Select-Object -First 1
if (-not $foodCat -or -not $incomeCat) { throw "Base categories not found" }

$customCat = Invoke-Api -Method "POST" -Path "/categories" -Token $tokenA -Body @{ name = "QA Suscripciones $suffix"; type = "EXPENSE"; color = "#8B5CF6"; icon = "tag" }
$updCat = Invoke-Api -Method "PUT" -Path ("/categories/" + $customCat.Data.id) -Token $tokenA -Body @{ name = "QA Apps $suffix"; type = "EXPENSE"; color = "#EC4899"; icon = "tag" }
$delBaseCat = Invoke-Api -Method "DELETE" -Path ("/categories/" + $foodCat.id) -Token $tokenA
$delCustomCat = Invoke-Api -Method "DELETE" -Path ("/categories/" + $customCat.Data.id) -Token $tokenA
Assert-Equal $customCat.Status 201 "Create custom category"
Assert-Equal $updCat.Status 200 "Update custom category"
Assert-Equal $delBaseCat.Status 404 "Block delete base category"
Assert-Equal $delCustomCat.Status 204 "Delete custom category"

Write-Output "=== PF-004: MOVIMIENTOS Y FIN-05-009 ==="
$today = (Get-Date).ToString("yyyy-MM-dd")
$month = [int](Get-Date).ToString("MM")
$year = [int](Get-Date).ToString("yyyy")
$txInc = Invoke-Api -Method "POST" -Path "/transactions" -Token $tokenA -Body @{ categoryId = $incomeCat.id; type = "INCOME"; amount = 3000000; description = "Salario QA"; transactionDate = $today }
$txExp = Invoke-Api -Method "POST" -Path "/transactions" -Token $tokenA -Body @{ categoryId = $foodCat.id; type = "EXPENSE"; amount = 750000; description = "Mercado QA"; transactionDate = $today }
$txTmp = Invoke-Api -Method "POST" -Path "/transactions" -Token $tokenA -Body @{ categoryId = $foodCat.id; type = "EXPENSE"; amount = 50000; description = "Temporal QA"; transactionDate = $today }
$txUpd = Invoke-Api -Method "PUT" -Path ("/transactions/" + $txTmp.Data.id) -Token $tokenA -Body @{ categoryId = $foodCat.id; type = "EXPENSE"; amount = 60000; description = "Temporal Editado"; transactionDate = $today }
$txDel = Invoke-Api -Method "DELETE" -Path ("/transactions/" + $txTmp.Data.id) -Token $tokenA

Assert-Equal $txInc.Status 201 "Create income"
Assert-Equal $txExp.Status 201 "Create expense"
Assert-Equal $txUpd.Status 200 "Update transaction"
Assert-Equal $txDel.Status 204 "Delete transaction"

# FIN-05-009 regression assertions on PostgreSQL
$txAll = Invoke-Api -Method "GET" -Path "/transactions?page=0&size=10" -Token $tokenA
$txEmptySearch = Invoke-Api -Method "GET" -Path "/transactions?search=&page=0&size=10" -Token $tokenA
$txMixedCase = Invoke-Api -Method "GET" -Path "/transactions?search=mErCaDo&type=EXPENSE&page=0&size=5" -Token $tokenA
$txNoMatch = Invoke-Api -Method "GET" -Path "/transactions?search=SinCoincidenciasXYZ" -Token $tokenA
Assert-Equal $txAll.Status 200 "GET /transactions without search"
Assert-Equal $txAll.Data.totalElements 2 "Total transactions count"
Assert-Equal $txEmptySearch.Status 200 "GET /transactions with empty search"
Assert-Equal $txMixedCase.Data.totalElements 1 "Case-insensitive search"
Assert-Equal $txNoMatch.Data.totalElements 0 "No-match search"

Write-Output "=== PF-005: PRESUPUESTOS ==="
$budget = Invoke-Api -Method "POST" -Path "/budgets" -Token $tokenA -Body @{ categoryId = $foodCat.id; month = $month; year = $year; limitAmount = 1000000; alertThresholdPct = 75 }
Assert-Equal $budget.Status 201 "Create budget"
Assert-Equal $budget.Data.alertStatus "WARNING" "75% budget status"

$txExtra = Invoke-Api -Method "POST" -Path "/transactions" -Token $tokenA -Body @{ categoryId = $foodCat.id; type = "EXPENSE"; amount = 150000; description = "Extra 90%"; transactionDate = $today }
$b90 = (Invoke-Api -Method "GET" -Path ("/budgets?month=$month&year=$year") -Token $tokenA).Data | Where-Object { $_.id -eq $budget.Data.id }
Assert-Equal $b90.alertStatus "CRITICAL" "90% budget status"

$txOver = Invoke-Api -Method "POST" -Path "/transactions" -Token $tokenA -Body @{ categoryId = $foodCat.id; type = "EXPENSE"; amount = 100000; description = "Exact 100%"; transactionDate = $today }
$b100 = (Invoke-Api -Method "GET" -Path ("/budgets?month=$month&year=$year") -Token $tokenA).Data | Where-Object { $_.id -eq $budget.Data.id }
Assert-Equal $b100.alertStatus "CRITICAL" "100% exact budget status"

$txExceeded = Invoke-Api -Method "POST" -Path "/transactions" -Token $tokenA -Body @{ categoryId = $foodCat.id; type = "EXPENSE"; amount = 100000; description = "Over 100%"; transactionDate = $today }
$bOver = (Invoke-Api -Method "GET" -Path ("/budgets?month=$month&year=$year") -Token $tokenA).Data | Where-Object { $_.id -eq $budget.Data.id }
Assert-Equal $bOver.alertStatus "EXCEEDED" ">100% budget status"

Invoke-Api -Method "DELETE" -Path ("/transactions/" + $txExtra.Data.id) -Token $tokenA | Out-Null
Invoke-Api -Method "DELETE" -Path ("/transactions/" + $txOver.Data.id) -Token $tokenA | Out-Null
Invoke-Api -Method "DELETE" -Path ("/transactions/" + $txExceeded.Data.id) -Token $tokenA | Out-Null

Write-Output "=== PF-006: METAS DE AHORRO ==="
$goal = Invoke-Api -Method "POST" -Path "/goals" -Token $tokenA -Body @{ name = "Meta QA"; targetAmount = 1000000; deadline = "2027-06-30" }
$contrib = Invoke-Api -Method "POST" -Path ("/goals/" + $goal.Data.id + "/contributions") -Token $tokenA -Body @{ amount = 200000; contributionDate = $today; note = "Aporte 1" }
$contribTmp = Invoke-Api -Method "POST" -Path ("/goals/" + $goal.Data.id + "/contributions") -Token $tokenA -Body @{ amount = 150000; contributionDate = $today; note = "Aporte tmp" }
$goalMid = Invoke-Api -Method "GET" -Path ("/goals/" + $goal.Data.id) -Token $tokenA
Assert-Equal ([decimal]$goalMid.Data.currentAmount) ([decimal]350000) "Goal amount before contribution deletion"
$delContrib = Invoke-Api -Method "DELETE" -Path ("/goals/" + $goal.Data.id + "/contributions/" + $contribTmp.Data.id) -Token $tokenA
$goalAfter = Invoke-Api -Method "GET" -Path ("/goals/" + $goal.Data.id) -Token $tokenA
Assert-Equal $goal.Status 201 "Create goal"
Assert-Equal $contrib.Status 201 "Create contribution"
Assert-Equal $delContrib.Status 204 "Delete contribution"
Assert-Equal ([decimal]$goalAfter.Data.currentAmount) ([decimal]200000) "Goal current amount recalculated"
Assert-Equal ([decimal]$goalAfter.Data.percentageCompleted) ([decimal]20) "Goal percentage"

Write-Output "=== PF-007: DASHBOARD Y ESTADISTICAS ==="
$dash = Invoke-Api -Method "GET" -Path ("/dashboard/summary?month=$month&year=$year") -Token $tokenA
$stats = Invoke-Api -Method "GET" -Path ("/statistics/categories?month=$month&year=$year&months=6") -Token $tokenA
Assert-Equal $dash.Status 200 "Dashboard summary"
Assert-Equal ([decimal]$dash.Data.totalBalance) ([decimal]2250000) "Dashboard balance"
Assert-Equal ([decimal]$dash.Data.monthlyIncome) ([decimal]3000000) "Dashboard income"
Assert-Equal ([decimal]$dash.Data.monthlyExpense) ([decimal]750000) "Dashboard expense"
Assert-Equal ([decimal]$dash.Data.totalSavedInGoals) ([decimal]200000) "Dashboard saved in goals"
Assert-Equal $stats.Status 200 "Statistics categories"

Write-Output "=== AISLAMIENTO MULTIUSUARIO ==="
$bGetTx = Invoke-Api -Method "GET" -Path ("/transactions/" + $txExp.Data.id) -Token $tokenB
$bDelTx = Invoke-Api -Method "DELETE" -Path ("/transactions/" + $txExp.Data.id) -Token $tokenB
$bPutBudget = Invoke-Api -Method "PUT" -Path ("/budgets/" + $budget.Data.id) -Token $tokenB -Body @{ categoryId = $foodCat.id; month = $month; year = $year; limitAmount = 500000; alertThresholdPct = 75 }
$bGetGoal = Invoke-Api -Method "GET" -Path ("/goals/" + $goal.Data.id) -Token $tokenB
$bPostContrib = Invoke-Api -Method "POST" -Path ("/goals/" + $goal.Data.id + "/contributions") -Token $tokenB -Body @{ amount = 10000; contributionDate = $today; note = "Unauthorized" }
$userAdminMetrics = Invoke-Api -Method "GET" -Path "/admin/metrics" -Token $tokenA
Assert-Equal $bGetTx.Status 404 "User B GET tx A blocked"
Assert-Equal $bDelTx.Status 404 "User B DEL tx A blocked"
Assert-Equal $bPutBudget.Status 404 "User B PUT budget A blocked"
Assert-Equal $bGetGoal.Status 404 "User B GET goal A blocked"
Assert-Equal $bPostContrib.Status 404 "User B POST contrib A blocked"
Assert-Equal $userAdminMetrics.Status 403 "USER accessing /admin/metrics blocked"

Write-Output "=== VALIDACIONES MONETARIAS ==="
$negTx = Invoke-Api -Method "POST" -Path "/transactions" -Token $tokenA -Body @{ categoryId = $foodCat.id; type = "EXPENSE"; amount = -100; description = "Neg"; transactionDate = $today }
$zeroTx = Invoke-Api -Method "POST" -Path "/transactions" -Token $tokenA -Body @{ categoryId = $foodCat.id; type = "EXPENSE"; amount = 0; description = "Zero"; transactionDate = $today }
Assert-Equal $negTx.Status 400 "Negative amount rejected"
Assert-Equal $zeroTx.Status 400 "Zero amount rejected"

Write-Output "=== FASE 06-B: RATE LIMITING Y CABECERAS NGINX ==="
$rateEmail = "rate_limit_$suffix@finanz.app"
for ($i = 1; $i -le 5; $i++) {
    $attempt = Invoke-Api -Method "POST" -Path "/auth/login" -Body @{ email = $rateEmail; password = "WrongPassword1!" }
    Assert-Equal $attempt.Status 401 "Login failure $i/5 returns 401"
}
$blockedAttempt = Invoke-Api -Method "POST" -Path "/auth/login" -Body @{ email = $rateEmail; password = "WrongPassword1!" }
Assert-Equal $blockedAttempt.Status 429 "6th failed login returns 429"

$rootUri = $BaseUrl -replace "/api$", "/"
$frontResp = Invoke-WebRequest -Method GET -Uri $rootUri -UseBasicParsing
Assert-Equal $frontResp.Headers["X-Content-Type-Options"] "nosniff" "Nginx X-Content-Type-Options"
Assert-Equal $frontResp.Headers["X-Frame-Options"] "DENY" "Nginx X-Frame-Options"
if (-not $frontResp.Headers["Content-Security-Policy"]) { throw "Missing Content-Security-Policy header" }
if (-not $frontResp.Headers["Referrer-Policy"]) { throw "Missing Referrer-Policy header" }
if (-not $frontResp.Headers["Permissions-Policy"]) { throw "Missing Permissions-Policy header" }

$apiResp = Invoke-WebRequest -Method GET -Uri "$BaseUrl/auth/me" -Headers @{ "Authorization" = "Bearer $tokenA" } -UseBasicParsing
if ($apiResp.Headers["Cache-Control"] -notlike "*no-store*") { throw "Missing no-store Cache-Control on /api/" }

Write-Output "ALL E2E ASSERTIONS PASSED (User A: $emailA)"

