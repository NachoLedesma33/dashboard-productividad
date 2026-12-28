export interface AgentInstructionOptions {
  mcpUrl: string;
  agentKey: string;
  project?: string;
}

export function buildMcpUrl(mcpUrl: string, project?: string): string {
  const trimmedProject = project?.trim();
  if (!trimmedProject) return mcpUrl;
  const url = new URL(mcpUrl);
  url.searchParams.set('project', trimmedProject);
  return url.toString();
}

export function buildAgentInstructions(options: AgentInstructionOptions): string {
  const effectiveUrl = buildMcpUrl(options.mcpUrl, options.project);
  const { agentKey } = options;
  const authHeader = `Bearer ${agentKey}`;
  const projectName = options.project?.trim() || '';

  const openCodeInline = JSON.stringify(
    {
      mcp: {
        servers: {
          enritmo: {
            type: 'remote',
            url: effectiveUrl,
            oauth: false,
            codemode: false,
            headers: { Authorization: authHeader },
          },
        },
      },
    },
    null,
    2,
  );

  const mcpServersJson = JSON.stringify(
    {
      mcpServers: {
        enritmo: {
          url: effectiveUrl,
          headers: { Authorization: authHeader },
        },
      },
    },
    null,
    2,
  );

  const rpcHeaderLines = [
    '-H "Content-Type: application/json"',
    '-H "Accept: application/json, text/event-stream"',
    `-H "Authorization: ${authHeader}"`,
  ].map((line) => `  ${line} \\`).join('\n');

  const defaultTasksArgs = projectName ? '{}' : '{"project":"*"}';

  return [
    'Conectate a mi tablero de tareas "En Ritmo" por MCP (Model Context Protocol). Tenés abajo 3 opciones según el cliente que uses; si ninguna aplica, usá el Plan B (HTTP directo).',
    '',
    '## Qué herramientas tenés (SOLO LECTURA)',
    'Nunca intentes crear, editar ni borrar tareas: estas herramientas solo leen.',
    '',
    '1. `list_projects` — argumentos: `{}` (sin parámetros). Devuelve proyectos con tareas pendientes y conteo por prioridad. Usala primero si no sabés qué proyectos existen.',
    '2. `list_tasks` — argumentos opcionales:',
    '   - `project`: string. Nombre exacto del proyecto, o `"*"` para todos. Omitirlo usa el proyecto por defecto de esta conexión (si lo tiene).',
    '   - `priority`: `"low"` | `"medium"` | `"high"`.',
    '   - `query`: string. Busca texto en el título (ignora mayúsculas y acentos).',
    '   - `includeCompleted`: boolean (default `false`, incluir completadas).',
    '   - `limit`: number entero 1..200 (default `50`).',
    '3. `project_summary` — argumentos: `{ "project": "NombreDelProyecto" }` (o `{}` si la URL ya tiene `?project=`). Resume pendientes por prioridad y recordatorios próximos o vencidos.',
    '',
    projectName
      ? `Alcance de esta conexión: filtrada por defecto al proyecto "${projectName}" (\`?project=\` en la URL). Si el usuario te pide explícitamente otros proyectos, pasá \`project: "*"\` en \`list_tasks\`.`
      : 'Alcance de esta conexión: todos mis proyectos. Pasá `project: "*"` en `list_tasks` si omitís filtros para ver todo.',
    '',
    '## Reglas de seguridad obligatorias',
    '- No cambies mi modelo de IA por defecto (`model`) ni la configuración de otros servidores MCP que ya tenga.',
    '- No escribas la clave en archivos dentro de un repositorio git ni la subas a commits. Guardala en la config global del usuario (fuera de repos) o en un archivo de secretos local con `{file:...}`.',
    '- Después de configurar, verificá que el servidor `enritmo` figure conectado y usá las herramientas en una sesión nueva (o tras reconectar MCP).',
    '- Cuando me preguntes por pendientes, no inventes datos: llamá a `list_projects`, `list_tasks` o `project_summary`. Si la respuesta indica que todavía no hay tareas sincronizadas, avisame que abra En Ritmo y toque el ícono de enlace.',
    '',
    '---',
    '',
    '## Opción 1 — OpenCode (recomendada si sos OpenCode)',
    '',
    `Endpoint MCP: \`${effectiveUrl}\``,
    `Header HTTP: \`Authorization: ${authHeader}\``,
    '',
    'Paso A: guardá la clave en un archivo local fuera de cualquier repo:',
    '- Ruta sugerida: `~/.config/opencode/secrets/enritmo-mcp-key` (en Windows: `%USERPROFILE%\\.config\\opencode\\secrets\\enritmo-mcp-key`).',
    `- Contenido exacto del archivo (sin espacios alrededor, idealmente sin salto de línea final): \`${agentKey}\``,
    '',
    'Paso B: fusioná este fragmento en la config global de OpenCode (`~/.config/opencode/opencode.json` o `%USERPROFILE%\\.config\\opencode\\opencode.json`), conservando el resto del archivo:',
    '',
    '```json',
    openCodeInline.replace(`"Bearer ${agentKey}"`, '"Bearer {file:~/.config/opencode/secrets/enritmo-mcp-key}"'),
    '```',
    '',
    'Si no podés escribir el archivo de secretos, usá el mismo bloque pero con `headers: { "Authorization": "' + authHeader + '" }` (el bloque JSON inline de arriba ya sirve).',
    '',
    'Paso C: verificá con `opencode mcp list` que `enritmo` aparezca `connected` (o `✓ enritmo connected`). Después decime que ya está listo.',
    '',
    '---',
    '',
    '## Opción 2 — Claude Code (CLI)',
    '',
    'Ejecutá en terminal:',
    '',
    '```bash',
    `claude mcp add --transport http --scope user enritmo "${effectiveUrl}" --header "Authorization: ${authHeader}"`,
    '```',
    '',
    'Verificá con `claude mcp list`. Abrí sesión nueva y llamá a `list_projects` para probar.',
    '',
    '---',
    '',
    '## Opción 3 — Cursor / clientes compatibles con `mcpServers`',
    '',
    'Agregá a la configuración MCP del cliente (sin borrar otros servidores):',
    '',
    '```json',
    mcpServersJson,
    '```',
    '',
    '---',
    '',
    '## Plan B — HTTP directo (si NO podés configurar servidores MCP)',
    '',
    'Elegí el bloque según tu shell exacta. Está probado contra el servidor real. El endpoint habla JSON-RPC sobre HTTP POST y devuelve JSON directo (o SSE con líneas `data:` si algún día cambia; abajo ya está contemplado).',
    '',
    '### A) Windows PowerShell (Windows PowerShell 5.1 y PowerShell 7+, sin curl):',
    'Usá este bloque en Windows: `cmd.exe` y Windows PowerShell 5.1 rompen las comillas de los `curl` de abajo.',
    '',
    'PowerShell nativo (sin curl):',
    '```powershell',
    '[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12',
    `$headers = @{ Authorization = "${authHeader}"; Accept = "application/json, text/event-stream" }`,
    `$url = "${effectiveUrl}"`,
    'function Invoke-EnRitmo($method, $params, $id) {',
    '  $body = @{ jsonrpc = "2.0"; id = $id; method = $method; params = $params } | ConvertTo-Json -Depth 10 -Compress',
    '  $bytes = [System.Text.Encoding]::UTF8.GetBytes($body)',
    '  $resp = Invoke-WebRequest -Method Post -Uri $url -Headers $headers -ContentType "application/json; charset=utf-8" -Body $bytes -UseBasicParsing',
    '  $ms = New-Object System.IO.MemoryStream',
    '  $resp.RawContentStream.CopyTo($ms)',
    '  $raw = [System.Text.Encoding]::UTF8.GetString($ms.ToArray())',
    '  if ($raw.TrimStart().StartsWith("data:") -or $raw.TrimStart().StartsWith("event:")) {',
    '    $raw = (($raw -split "`n" | Where-Object { $_ -like "data:*" } | Select-Object -First 1).Substring(5)).Trim()',
    '  }',
    '  $obj = $raw | ConvertFrom-Json',
    '  if ($obj.error) { throw ($obj.error | ConvertTo-Json -Compress) }',
    '  if ($obj.result.content) { return ($obj.result.content | ForEach-Object { $_.text }) -join "`n" }',
    '  return ($obj | ConvertTo-Json -Depth 10)',
    '}',
    '# 1) Ver mis proyectos pendientes:',
    'Invoke-EnRitmo "tools/call" @{ name = "list_projects"; arguments = @{} } 1',
    '# 2) Listar tareas:',
    projectName
      ? 'Invoke-EnRitmo "tools/call" @{ name = "list_tasks"; arguments = @{} } 2'
      : 'Invoke-EnRitmo "tools/call" @{ name = "list_tasks"; arguments = @{ project = "*" } } 2',
    '# 3) Resumen de un proyecto (cambiá el nombre por el real):',
    'Invoke-EnRitmo "tools/call" @{ name = "project_summary"; arguments = @{ project = "General" } } 3',
    '# 4) Buscar texto (ejemplo con tilde, UTF-8 seguro):',
    'Invoke-EnRitmo "tools/call" @{ name = "list_tasks"; arguments = @{ query = "Café"; project = "*" } } 4',
    '```',
    '',
    '### B) bash / Git Bash (macOS, Linux, Git Bash en Windows — NO usar desde cmd.exe ni PowerShell 5.1):',
    '',
    'Listar herramientas:',
    '```bash',
    `curl -sS -X POST "${effectiveUrl}" \\`,
    rpcHeaderLines,
    `  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'`,
    '```',
    '',
    'Ver mis proyectos pendientes:',
    '```bash',
    `curl -sS -X POST "${effectiveUrl}" \\`,
    rpcHeaderLines,
    `  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list_projects","arguments":{}}}'`,
    '```',
    '',
    'Listar tareas:',
    '```bash',
    `curl -sS -X POST "${effectiveUrl}" \\`,
    rpcHeaderLines,
    `  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_tasks","arguments":${defaultTasksArgs}}}'`,
    '```',
    '',
    'Resumen de un proyecto (cambiá `General` por el nombre real):',
    '```bash',
    `curl -sS -X POST "${effectiveUrl}" \\`,
    rpcHeaderLines,
    `  -d '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"project_summary","arguments":{"project":"General"}}}'`,
    '```',
  ].join('\n');
}
