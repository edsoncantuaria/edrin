import { formatTaxId, isTaxId } from "./br";

/** Ao sair do campo: aplica a máscara de CPF/CNPJ e marca o valor inválido no próprio controle. */
export function maskTaxInput(input: HTMLInputElement, invalid: string): void {
  input.value = formatTaxId(input.value);
  input.setCustomValidity(input.value && !isTaxId(input.value) ? invalid : "");
  input.setAttribute("aria-invalid", String(!input.validity.valid));
}
