'use strict';

const printButton = document.querySelector('#worksheet-print');
const fields = [...document.querySelectorAll('.worksheet-option input, .worksheet-option textarea')];
const printValues = fields.map(field => {
  const value = document.createElement('div');
  value.className = 'print-value';
  field.after(value);
  return value;
});

function updatePrintValues() {
  fields.forEach((field, index) => {
    printValues[index].textContent = field.value.trim() || '—';
  });
}

window.addEventListener('beforeprint', updatePrintValues);
printButton.addEventListener('click', () => {
  updatePrintValues();
  window.print();
});
document.querySelector('#worksheet').classList.add('print-ready');
printButton.hidden = false;
