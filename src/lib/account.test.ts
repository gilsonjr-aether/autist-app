import { describe, expect, it } from "vitest";
import {
  canExportFamily,
  describeDevice,
  exportFilename,
  failureAlert,
  failureAlertText,
  forbiddenExportKeys,
  groupSecret,
  isDeleteConfirmation,
  isTheme,
  isTotpCodeFormat,
  loginReasonLabel,
  maskIp,
  newPasswordMismatch,
  normalizeTotpCode,
  parseIdList,
  planAccountDeletion,
  protectionLevel,
  sameIdSet,
  securityChangeLabel,
  whenLabel,
} from "./account";

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1",
  iphoneInstagram:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.0",
  ipad: "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  androidSamsung:
    "Mozilla/5.0 (Linux; Android 13; SAMSUNG SM-A515F) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0.0.0 Mobile Safari/537.36",
  androidTablet:
    "Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  windowsEdge:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0",
  windowsChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  windowsFirefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0",
  macSafari:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  linuxFirefox: "Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0",
  chromebook:
    "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
};

describe("describeDevice", () => {
  it("reconhece celulares e navegadores comuns no Brasil", () => {
    expect(describeDevice(UA.iphoneSafari)).toMatchObject({ os: "iPhone", browser: "Safari", kind: "phone", label: "iPhone · Safari" });
    expect(describeDevice(UA.iphoneChrome).label).toBe("iPhone · Chrome");
    expect(describeDevice(UA.iphoneInstagram).label).toBe("iPhone · Instagram");
    expect(describeDevice(UA.androidChrome)).toMatchObject({ os: "Android", browser: "Chrome", kind: "phone", emoji: "📱" });
    expect(describeDevice(UA.androidSamsung).label).toBe("Android · Samsung Internet");
  });

  it("diferencia tablets", () => {
    expect(describeDevice(UA.ipad)).toMatchObject({ os: "iPad", kind: "tablet" });
    expect(describeDevice(UA.androidTablet)).toMatchObject({ os: "Tablet Android", kind: "tablet" });
  });

  it("reconhece computadores", () => {
    expect(describeDevice(UA.windowsEdge).label).toBe("Windows · Edge");
    expect(describeDevice(UA.windowsChrome).label).toBe("Windows · Chrome");
    expect(describeDevice(UA.windowsFirefox).label).toBe("Windows · Firefox");
    expect(describeDevice(UA.macSafari)).toMatchObject({ label: "Mac · Safari", kind: "computer", emoji: "💻" });
    expect(describeDevice(UA.linuxFirefox).label).toBe("Linux · Firefox");
    expect(describeDevice(UA.chromebook).label).toBe("Chromebook · Chrome");
  });

  it("não inventa quando não sabe", () => {
    expect(describeDevice(null)).toMatchObject({ label: "Aparelho desconhecido", kind: "unknown", os: null, browser: null });
    expect(describeDevice("")).toMatchObject({ label: "Aparelho desconhecido" });
    expect(describeDevice("curl/8.4.0").label).toBe("Aparelho desconhecido");
  });
});

describe("maskIp", () => {
  it("esconde os dois últimos blocos do IPv4", () => {
    expect(maskIp("189.45.123.200")).toBe("189.45.***.***");
    expect(maskIp(" 10.0.0.1 ")).toBe("10.0.***.***");
  });

  it("trata IPv4 dentro de IPv6", () => {
    expect(maskIp("::ffff:189.45.12.7")).toBe("189.45.***.***");
  });

  it("mantém só os dois primeiros grupos do IPv6", () => {
    expect(maskIp("2804:14C:5B:8000::1")).toBe("2804:14c:****:****");
    expect(maskIp("::1")).toBe("***");
  });

  it("nunca mostra formato desconhecido e devolve null sem IP", () => {
    expect(maskIp("meu-servidor.local")).toBe("***");
    expect(maskIp("<script>")).toBe("***");
    expect(maskIp(null)).toBeNull();
    expect(maskIp("  ")).toBeNull();
  });
});

describe("loginReasonLabel", () => {
  it("traduz os motivos do histórico", () => {
    expect(loginReasonLabel("PASSWORD_OK")).toBe("Entrada com senha");
    expect(loginReasonLabel("BAD_PASSWORD")).toBe("Senha errada");
    expect(loginReasonLabel("LOCKED")).toBe("Bloqueado após tentativas");
    expect(loginReasonLabel("TOTP_OK")).toBe("Código de verificação correto");
    expect(loginReasonLabel("TOTP_FAIL")).toBe("Código de verificação errado");
    expect(loginReasonLabel("REGISTER")).toBe("Conta criada");
    expect(loginReasonLabel("RECOVERY_OK")).toMatch(/recuperação/);
    expect(loginReasonLabel("RECOVERY_FAIL")).toMatch(/recuperação/);
    expect(loginReasonLabel("RATE_LIMIT")).toMatch(/tentativas/);
  });

  it("tem um rótulo neutro para motivos novos", () => {
    expect(loginReasonLabel("ALGO_NOVO")).toBe("Acesso");
    expect(loginReasonLabel(null)).toBe("Acesso");
  });
});

describe("failureAlert", () => {
  const now = new Date("2026-10-07T15:00:00Z");
  const ago = (h: number) => new Date(now.getTime() - h * 3600_000);

  it("conta só falhas dentro da janela", () => {
    const r = failureAlert(
      [
        { success: false, createdAt: ago(2) },
        { success: true, createdAt: ago(1) },
        { success: false, createdAt: ago(30) },
        { success: false, createdAt: ago(24 * 8) },
      ],
      now
    );
    expect(r).toEqual({ count: 2, last: ago(2) });
  });

  it("devolve null sem falhas recentes", () => {
    expect(failureAlert([{ success: true, createdAt: ago(1) }], now)).toBeNull();
    expect(failureAlert([], now)).toBeNull();
  });

  it("escreve a frase no singular e no plural", () => {
    expect(failureAlertText(1)).toBe("1 tentativa de entrada que deu errado nos últimos 7 dias.");
    expect(failureAlertText(3)).toBe("3 tentativas de entrada que deram errado nos últimos 7 dias.");
  });
});

describe("protectionLevel", () => {
  it("é básica só com a senha", () => {
    const p = protectionLevel({ hasRecoveryCode: false, totpEnabled: false });
    expect(p).toMatchObject({ score: 1, total: 3, label: "Básica", tone: "warn" });
    expect(p.next?.href).toBe("/seguranca/recuperacao");
  });

  it("sugere o que falta quando é boa", () => {
    const semTotp = protectionLevel({ hasRecoveryCode: true, totpEnabled: false });
    expect(semTotp).toMatchObject({ score: 2, label: "Boa" });
    expect(semTotp.next?.href).toBe("/seguranca/duas-etapas");
    const semCodigo = protectionLevel({ hasRecoveryCode: false, totpEnabled: true });
    expect(semCodigo.next?.href).toBe("/seguranca/recuperacao");
    expect(semCodigo.message).toMatch(/código de recuperação/);
  });

  it("é forte com tudo ativo", () => {
    const p = protectionLevel({ hasRecoveryCode: true, totpEnabled: true });
    expect(p).toMatchObject({ score: 3, label: "Forte", tone: "pos", next: null });
  });
});

describe("senha e código", () => {
  it("confere confirmação e senha repetida", () => {
    expect(newPasswordMismatch("velha123", "nova12345", "nova12345")).toBeNull();
    expect(newPasswordMismatch("velha123", "nova12345", "nova1234")).toMatch(/confirmação/);
    expect(newPasswordMismatch("igual123", "igual123", "igual123")).toMatch(/diferente/);
  });

  it("agrupa a chave em blocos de 4", () => {
    expect(groupSecret("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567ABCD")).toBe("ABCD EFGH IJKL MNOP QRST UVWX YZ23 4567 ABCD");
    expect(groupSecret("abcdefg")).toBe("ABCD EFG");
    expect(groupSecret("")).toBe("");
  });

  it("limpa o código digitado", () => {
    expect(normalizeTotpCode(" 123 456 ")).toBe("123456");
    expect(normalizeTotpCode("123-456")).toBe("123456");
    expect(normalizeTotpCode(null)).toBe("");
    expect(isTotpCodeFormat("123456")).toBe(true);
    expect(isTotpCodeFormat("12345")).toBe(false);
    expect(isTotpCodeFormat("12345a")).toBe(false);
  });
});

describe("conta", () => {
  it("valida o tema", () => {
    expect(isTheme("auto")).toBe(true);
    expect(isTheme("dark")).toBe(true);
    expect(isTheme("sepia")).toBe(false);
    expect(isTheme(undefined)).toBe(false);
  });
});

describe("exclusão da conta", () => {
  it("aceita EXCLUIR sem diferenciar maiúsculas", () => {
    expect(isDeleteConfirmation("EXCLUIR")).toBe(true);
    expect(isDeleteConfirmation("  Excluir ")).toBe(true);
    expect(isDeleteConfirmation("excluir conta")).toBe(false);
    expect(isDeleteConfirmation("")).toBe(false);
    expect(isDeleteConfirmation(null)).toBe(false);
  });

  it("apaga só famílias em que a pessoa é a única responsável principal", () => {
    const plan = planAccountDeletion("ana", [
      {
        familyId: "f1",
        familyName: "Família do Theo",
        role: "OWNER",
        members: [
          { userId: "ana", role: "OWNER" },
          { userId: "vo", role: "EDITOR" },
          { userId: "fono", role: "VIEWER" },
        ],
      },
      {
        familyId: "f2",
        familyName: "Família da Bia",
        role: "OWNER",
        members: [
          { userId: "ana", role: "OWNER" },
          { userId: "pai", role: "OWNER" },
        ],
      },
      { familyId: "f3", familyName: "Família da Lua", role: "EDITOR", members: [{ userId: "x", role: "OWNER" }, { userId: "ana", role: "EDITOR" }] },
      { familyId: "f4", familyName: "Só eu", role: "OWNER", members: [{ userId: "ana", role: "OWNER" }] },
    ]);
    expect(plan.familiesToDelete).toEqual([
      { id: "f1", name: "Família do Theo", otherMembers: 2 },
      { id: "f4", name: "Só eu", otherMembers: 0 },
    ]);
    expect(plan.familiesToLeave.map((f) => f.id)).toEqual(["f2", "f3"]);
  });

  it("compara a lista de famílias vista na tela", () => {
    expect(parseIdList("b, a,a,,c")).toEqual(["a", "b", "c"]);
    expect(parseIdList("ok,<x>,'; drop")).toEqual(["ok"]);
    expect(parseIdList(undefined)).toEqual([]);
    expect(sameIdSet(["a", "b"], ["b", "a"])).toBe(true);
    expect(sameIdSet(["a"], ["a", "b"])).toBe(false);
    expect(sameIdSet([], [])).toBe(true);
  });
});

describe("exportação", () => {
  it("só exporta famílias em que a pessoa registra", () => {
    expect(canExportFamily("OWNER")).toBe(true);
    expect(canExportFamily("EDITOR")).toBe(true);
    expect(canExportFamily("VIEWER")).toBe(false);
  });

  it("nomeia o arquivo com a data de Brasília", () => {
    // 02:00 UTC do dia 8 ainda é dia 7 em Brasília
    expect(exportFilename(new Date("2026-10-08T02:00:00Z"))).toBe("caminho-azul-dados-2026-10-07.json");
  });

  it("acha campos proibidos em qualquer nível", () => {
    expect(forbiddenExportKeys({ conta: { nome: "Ana" }, familias: [{ criancas: [{ nome: "Theo" }] }] })).toEqual([]);
    expect(
      forbiddenExportKeys({
        conta: { passwordHash: "x" },
        familias: [{ calendarToken: "y", links: [{ tokenHash: "z" }] }],
        extra: { TOTPSECRET: "w" },
      })
    ).toEqual(["$.conta.passwordHash", "$.familias[0].calendarToken", "$.familias[0].links[0].tokenHash", "$.extra.TOTPSECRET"]);
  });
});

describe("whenLabel", () => {
  // 07/10/2026 15:00 em Brasília
  const now = new Date("2026-10-07T18:00:00Z");

  it("usa Hoje/Ontem com a hora de Brasília", () => {
    expect(whenLabel(new Date("2026-10-07T17:30:00Z"), now)).toBe("Hoje às 14:30");
    // 01:30 UTC do dia 7 = 22:30 do dia 6 em Brasília
    expect(whenLabel(new Date("2026-10-07T01:30:00Z"), now)).toBe("Ontem às 22:30");
  });

  it("usa o dia da semana na última semana e a data completa antes disso", () => {
    expect(whenLabel(new Date("2026-10-04T12:00:00Z"), now)).toMatch(/^dom\.?, 4 de out\.? às 09:00$/);
    expect(whenLabel(new Date("2026-09-20T12:00:00Z"), now)).toBe("20/09/2026 às 09:00");
  });
});

describe("securityChangeLabel", () => {
  it("traduz as ações de segurança e usa o resumo nas outras", () => {
    expect(securityChangeLabel("PASSWORD")).toBe("Senha trocada");
    expect(securityChangeLabel("TOTP_ON", "qualquer")).toBe("Verificação em duas etapas ativada");
    expect(securityChangeLabel("UPDATE", "Novo código de recuperação")).toBe("Novo código de recuperação");
    expect(securityChangeLabel("UPDATE", null)).toBe("Mudança na conta");
  });
});
