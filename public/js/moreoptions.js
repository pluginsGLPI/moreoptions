/**
 * -------------------------------------------------------------------------
 * MoreOptions plugin for GLPI
 * -------------------------------------------------------------------------
 *
 * MIT License
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 * -------------------------------------------------------------------------
 * @copyright Copyright (C) 2025 by the MoreOptions plugin team.
 * @license   MIT https://opensource.org/licenses/mit-license.php
 * @link      https://github.com/pluginsGLPI/moreoptions
 * -------------------------------------------------------------------------
 */

(function () {
    'use strict';

    function initConfigForm() {
        document.querySelectorAll('form[data-moreoptions-config-form]:not([data-moreoptions-config-form-ready])').forEach(function (form) {
            form.setAttribute('data-moreoptions-config-form-ready', '');
            var rand = form.dataset.moRand;
            var tree = document.getElementById('mo-escalation-tree-' + rand);

            // The page is reloaded once saved: back on the tab it was saved from.
            var key = 'moreoptions_config_tab';
            try {
                var saved = sessionStorage.getItem(key);
                sessionStorage.removeItem(key);
                var tab = saved !== null ? form.querySelector('[data-mo-tab="' + CSS.escape(saved) + '"]') : null;
                if (tab !== null) {
                    bootstrap.Tab.getOrCreateInstance(tab).show();
                }
            } catch (e) {
                // No storage (private browsing): the first tab is shown.
            }

            form.addEventListener('submit', function () {
                try {
                    var active = form.querySelector('.nav-link.active');
                    sessionStorage.setItem(key, active && active.dataset.moTab ? active.dataset.moTab : '');
                } catch (e) {
                    // No storage: the tab is not remembered.
                }
            });

            // The buttons of the form give way to the one below the tree.
            var buttons = form.querySelector('.form-button-separator');
            var show = function (tab_id) {
                var is_filter = tab_id === 'mo-tab-escalate_filter-' + rand;
                tree.classList.toggle('d-none', !is_filter);
                if (buttons) {
                    buttons.classList.toggle('d-none', is_filter);
                }
            };
            document.querySelectorAll('[id^="mo-tab-"][id$="-' + CSS.escape(rand) + '"]').forEach(function (tab) {
                tab.addEventListener('shown.bs.tab', function () {
                    show(tab.id);
                });
            });
            var active_tab = form.querySelector('.nav-link.active');
            show(active_tab ? active_tab.id : undefined);

            // "Inherit" and the profiles exclude each other: choosing one removes the other(s).
            var inherit = form.dataset.moInherit;
            $(form).find('.mo-profiles select').on('select2:select', function (event) {
                var chosen = event.params.data.id;
                var values = $(event.target).val() || [];
                var kept = chosen === inherit ? [inherit] : values.filter(function (value) {
                    return value !== inherit;
                });
                if (kept.length !== values.length) {
                    $(event.target).val(kept).trigger('change');
                }
            });

            var save_all = tree.querySelector('[data-mo-save-all]');
            if (save_all) {
                save_all.addEventListener('click', function (event) {
                    var button = event.currentTarget;
                    var instances = window.GlpiPluginMoreoptionsEscalationGraph ? window.GlpiPluginMoreoptionsEscalationGraph.instances : [];
                    var editor = Array.from(instances).find(function (instance) {
                        return tree.contains(instance.container);
                    });
                    button.disabled = true;
                    // The settings are only saved once the tree is: a refused tree shows why, and keeps both.
                    (editor ? editor.save() : Promise.resolve(true)).then(function (saved) {
                        if (saved) {
                            form.requestSubmit(form.querySelector('button[name="update"]'));
                        } else {
                            button.disabled = false;
                        }
                    });
                });
            }
        });
    }

    function initSolutionWarning() {
        document.querySelectorAll('[data-moreoptions-solution-warning]:not([data-moreoptions-solution-warning-ready])').forEach(function (marker) {
            marker.setAttribute('data-moreoptions-solution-warning-ready', '');
            var footer = marker.closest('#itil-footer');
            var solutionToggle = footer ? footer.querySelector('[data-bs-target="#new-ITILSolution-block"]') : null;
            if (!solutionToggle) {
                return;
            }

            solutionToggle.style.fontWeight = 'normal';
            solutionToggle.style.cursor = 'not-allowed';

            solutionToggle.style.display = 'flex';
            solutionToggle.style.alignItems = 'center';
            solutionToggle.style.justifyContent = 'space-between';
            solutionToggle.style.gap = '.5rem';
            solutionToggle.style.opacity = '0.6';

            var contentWrapper = document.createElement('span');
            contentWrapper.style.display = 'inline-flex';
            contentWrapper.style.alignItems = 'center';
            contentWrapper.style.gap = '.5rem';
            contentWrapper.style.opacity = '0.6';
            while (solutionToggle.firstChild) {
                contentWrapper.appendChild(solutionToggle.firstChild);
            }
            solutionToggle.appendChild(contentWrapper);

            var lock = document.createElement('i');
            lock.className = 'ti ti-lock text-muted';
            lock.setAttribute('aria-hidden', 'true');
            solutionToggle.appendChild(lock);

            // A tooltip, not a popover: core styles popovers with a light background, tooltips stay dark.
            // Created through the JS API: the toggle keeps its `data-bs-toggle="collapse"`, Bootstrap honoring one value only.
            if (typeof bootstrap !== 'undefined' && bootstrap.Tooltip) {
                new bootstrap.Tooltip(solutionToggle, {
                    delay: {show: 50, hide: 50},
                    html: true,
                    placement: 'right',
                    trigger: 'hover focus',
                    title: JSON.parse(marker.getAttribute('data-moreoptions-solution-warning')),
                });
            }
        });
    }

    function initMandatoryFields() {
        document.querySelectorAll('[data-moreoptions-mandatory-fields]:not([data-moreoptions-mandatory-fields-ready])').forEach(function (marker) {
            marker.setAttribute('data-moreoptions-mandatory-fields-ready', '');
            var fieldLabels = JSON.parse(marker.getAttribute('data-moreoptions-mandatory-fields'));
            var form = marker.closest('form');
            if (!form) {
                return;
            }

            Object.keys(fieldLabels).forEach(function (name) {
                var fieldContainer = form.querySelector('[data-testid="form-field-' + name + '"]');
                var label = fieldContainer ? fieldContainer.querySelector('label') : null;
                if (label && !label.querySelector('.moreoptions-required-mark')) {
                    var mark = document.createElement('span');
                    mark.className = 'required moreoptions-required-mark';
                    mark.textContent = '*';
                    label.appendChild(document.createTextNode(' '));
                    label.appendChild(mark);
                }
            });
        });
    }

    function initEscalationButton() {
        document.querySelectorAll('[data-moreoptions-escalation-button]:not([data-moreoptions-escalation-button-ready])').forEach(function (marker) {
            marker.setAttribute('data-moreoptions-escalation-button-ready', '');
            var config = JSON.parse(marker.getAttribute('data-moreoptions-escalation-button'));
            var container = marker.closest('#itil-object-container');
            if (!container) {
                return;
            }

            var label_row = container.querySelector('[data-testid="form-field-assign"] > .d-flex');
            if (!label_row || label_row.querySelector('.moreoptions-escalate-btn')) {
                return;
            }

            // The target group is preselected on the client side, once the form is shown
            var openEscalationForm = function (group) {
                glpi_ajax_dialog({
                    url: config.url,
                    method: 'get',
                    params: {
                        itemtype: config.itemtype,
                        items_id: config.items_id,
                    },
                    title: config.escalate_label,
                    dialogclass: 'modal-lg',
                    show: function (event) {
                        if (!group) {
                            return;
                        }
                        var select = event.target.querySelector('select[name="groups_id"]');
                        if (select) {
                            $(select).append(new Option(group.name, group.id, true, true)).trigger('change');
                        }
                    },
                });
            };

            if (config.can_escalate) {
                var button = document.createElement('button');
                button.type = 'button';
                button.className = 'btn btn-sm btn-ghost-secondary moreoptions-escalate-btn ms-2 py-0 px-1';
                button.title = config.escalate_label;
                button.innerHTML = '<i class="ti ti-escalator-up me-1"></i>'
                    + '<span>' + _.escape(config.escalate_label) + '</span>';
                button.addEventListener('click', function () {
                    openEscalationForm(null);
                });

                label_row.appendChild(button);
            }

            var history_template = document.getElementById(marker.id + '-history');
            if (!history_template) {
                return;
            }

            var history_button = document.createElement('button');
            history_button.type = 'button';
            history_button.className = 'btn btn-sm btn-ghost-secondary moreoptions-escalate-btn moreoptions-escalation-history-btn ms-1 py-0 px-1';
            history_button.title = config.history_label;
            history_button.setAttribute('aria-label', config.history_label);
            history_button.innerHTML = '<i class="ti ti-history"></i>';
            label_row.appendChild(history_button);

            // The content is a DOM element, not a string: it is not sanitized, so its buttons are kept
            var history_content = history_template.content.firstElementChild.cloneNode(true);
            var popover = new bootstrap.Popover(history_button, {
                title: config.history_label,
                content: history_content,
                html: true,
                placement: 'bottom',
                trigger: 'manual',
                customClass: 'moreoptions-escalation-history-popover',
            });

            history_button.addEventListener('click', function () {
                popover.toggle();
            });

            history_button.addEventListener('shown.bs.popover', function () {
                history_content.querySelectorAll('[data-bs-toggle="tooltip"]').forEach(function (node) {
                    bootstrap.Tooltip.getOrCreateInstance(node);
                });
            });

            // Close the popover when clicking outside of it
            document.addEventListener('click', function (event) {
                if (!history_button.contains(event.target) && !history_content.contains(event.target)) {
                    popover.hide();
                }
            });

            history_content.querySelectorAll('.moreoptions-reescalate-btn:not([disabled])').forEach(function (reescalate_button) {
                reescalate_button.addEventListener('click', function () {
                    var tooltip = bootstrap.Tooltip.getInstance(reescalate_button.parentElement);
                    if (tooltip) {
                        tooltip.hide();
                    }
                    popover.hide();
                    openEscalationForm({
                        id: reescalate_button.dataset.groupsId,
                        name: reescalate_button.dataset.groupsName,
                    });
                });
            });
        });
    }

    function initEscalationTimeline() {
        document.querySelectorAll('[data-moreoptions-escalation-timeline]:not([data-moreoptions-escalation-timeline-ready])').forEach(function (marker) {
            marker.setAttribute('data-moreoptions-escalation-timeline-ready', '');
            var config = JSON.parse(marker.getAttribute('data-moreoptions-escalation-timeline'));
            var container = marker.closest('#itil-object-container');
            if (!container) {
                return;
            }

            container.querySelectorAll('.timeline-item.moreoptions-escalation:not([data-moreoptions-ready])').forEach(function (entry) {
                var header = entry.querySelector('.timeline-header');
                var buttons = entry.querySelector('.timeline-header .timeline-item-buttons');
                if (!header || !buttons) {
                    return;
                }
                entry.setAttribute('data-moreoptions-ready', '1');

                var summary = entry.querySelector('.read-only-content .moreoptions-escalation-summary');
                if (summary) {
                    header.prepend(summary);
                }

                var toggle = entry.querySelector('.read-only-content .moreoptions-escalation-toggle');
                if (toggle) {
                    buttons.prepend(toggle);
                }

                var private_icon = buttons.querySelector('.is-private');
                if (private_icon) {
                    var separator = document.createElement('span');
                    separator.className = 'moreoptions-escalation-separator';
                    separator.setAttribute('aria-hidden', 'true');
                    separator.textContent = '|';

                    private_icon.classList.remove('ms-2');
                    private_icon.before(separator);
                }
            });

            // The timeline filter is rendered after the timeline actions, so wait for it.
            $(function () {
                var filters = container.querySelector('#filter-timeline-popover .list-group');
                if (!filters || filters.querySelector('#timeline-filter-moreoptions-escalation')) {
                    return;
                }

                var filter = $(
                    '<li class="list-group-item list-group-item-action py-1">'
                    + '<div class="form-check form-switch trigger-filter moreoptions-escalation" role="button">'
                    + '<input class="form-check-input" type="checkbox" id="timeline-filter-moreoptions-escalation" autocomplete="off" checked data-itemtype="moreoptions-escalation" />'
                    + '<label class="form-check-label" for="timeline-filter-moreoptions-escalation" role="button">'
                    + '<i class="ms-2" aria-hidden="true"></i> '
                    + '</label>'
                    + '</div>'
                    + '</li>'
                );
                filter.find('i').addClass(config.icon);
                filter.find('label').append(document.createTextNode(config.title));

                // Before "Historical", which is the last one and unchecked by default
                var log_filter = filters.querySelector('.trigger-filter.Log');
                if (log_filter) {
                    filter.insertBefore(log_filter.closest('li'));
                } else {
                    filter.appendTo(filters);
                }
            });
        });
    }

    initConfigForm();
    initSolutionWarning();
    initMandatoryFields();
    initEscalationButton();
    initEscalationTimeline();
})();
