import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createTransport, type Transporter } from "nodemailer";

export interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

type Provider = "resend" | "smtp" | "console";

/**
 * Envía correos con el primer proveedor configurado en el .env:
 * Resend (RESEND_API_KEY), SMTP (SMTP_HOST, por ejemplo Gmail) o,
 * si no hay ninguno, los muestra en la consola: útil en local.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  readonly provider: Provider;
  private readonly from: string;
  private readonly resendKey?: string;
  private readonly smtp?: Transporter;

  constructor(config: ConfigService) {
    this.from = config.get<string>(
      "MAIL_FROM",
      "Barbería Filo <reservas@example.com>",
    );
    this.resendKey = config.get<string>("RESEND_API_KEY") || undefined;
    const smtpHost = config.get<string>("SMTP_HOST");

    if (this.resendKey) {
      this.provider = "resend";
    } else if (smtpHost) {
      this.provider = "smtp";
      const port = Number(config.get<string>("SMTP_PORT", "465"));
      this.smtp = createTransport({
        host: smtpHost,
        port,
        secure: port === 465,
        auth: {
          user: config.get<string>("SMTP_USER"),
          pass: config.get<string>("SMTP_PASS"),
        },
      });
    } else {
      this.provider = "console";
    }
  }

  async send(mail: Mail) {
    switch (this.provider) {
      case "resend": {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ from: this.from, ...mail }),
        });
        if (!response.ok) {
          throw new Error(
            `Resend respondió ${response.status}: ${await response.text()}`,
          );
        }
        return;
      }
      case "smtp":
        await this.smtp!.sendMail({ from: this.from, ...mail });
        return;
      default:
        this.logger.log(
          `Correo (sin proveedor configurado) para ${mail.to}\n` +
            `Asunto: ${mail.subject}\n${mail.text}`,
        );
    }
  }

  /** Envía sin hacer esperar a quien reserva; si falla, queda en el log. */
  sendInBackground(mail: Mail) {
    this.send(mail).catch((error: unknown) => {
      this.logger.error(
        `No se pudo enviar el correo a ${mail.to}`,
        error instanceof Error ? error.stack : String(error),
      );
    });
  }
}
