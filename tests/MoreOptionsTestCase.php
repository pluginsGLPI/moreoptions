<?php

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

namespace GlpiPlugin\Moreoptions\Tests;

use Auth;
use Glpi\Tests\DbTestCase;
use GlpiPlugin\Moreoptions\Config;
use Group;
use Group_User;
use Notification;
use Notification_NotificationTemplate;
use NotificationTarget;
use NotificationTemplate;
use NotificationTemplateTranslation;
use Profile;
use Profile_User;
use QueuedNotification;
use Session;
use User;
use UserEmail;

abstract class MoreOptionsTestCase extends DbTestCase
{
    public const TU_USER = 'glpi';

    public const TU_PASS = 'glpi';

    public function setUp(): void
    {
        parent::setUp();
        // Each test rolls back its transaction, so configurations resolved by a previous test are stale.
        Config::clearConfigCache();
    }

    /**
     * Login with the test user
     */
    protected function login(
        string $user_name = self::TU_USER,
        string $user_pass = self::TU_PASS,
        bool $noauto = true,
        bool $expected = true,
    ): Auth {
        Session::destroy();
        Session::start();

        $auth = new Auth();
        $this->assertEquals($expected, $auth->login($user_name, $user_pass, $noauto));

        return $auth;
    }

    /**
     * Logout the current user
     */
    protected function logOut(): void
    {
        $ctime = $_SESSION['glpi_currenttime'] ?? null;
        Session::destroy();
        if ($ctime) {
            $_SESSION['glpi_currenttime'] = $ctime;
        }
    }

    /**
     * Create a test configuration for the plugin
     * @param array<string, mixed> $options
     */
    protected function createTestConfig(array $options = []): Config
    {
        $default_config = [
            'is_active' => 1,
            'entities_id' => 0,
            'take_item_group_ticket' => 0,
            'take_requester_group_ticket' => 0,
            'take_technician_group_ticket' => 0,
            'take_item_group_change' => 0,
            'take_requester_group_change' => 0,
            'take_technician_group_change' => 0,
            'take_item_group_problem' => 0,
            'take_requester_group_problem' => 0,
            'take_technician_group_problem' => 0,
            'require_technician_to_close_ticket' => 0,
            'require_technicians_group_to_close_ticket' => 0,
            'require_category_to_close_ticket' => 0,
            'require_location_to_close_ticket' => 0,
            'require_solution_to_close_ticket' => 0,
            'prevent_closure_ticket' => 0,
            'prevent_closure_change' => 0,
            'prevent_closure_problem' => 0,
            'mandatory_task_category' => 0,
            'mandatory_task_duration' => 0,
            'mandatory_task_user' => 0,
            'mandatory_task_group' => 0,
        ];

        $input = array_merge($default_config, $options);

        return $this->createItem(Config::class, $input);
    }

    /**
     * Update the test configuration
     * @param array<string, mixed> $updates
     */
    protected function updateTestConfig(Config $config, array $updates): bool
    {
        $result = $this->updateItem(Config::class, $config->getID(), $updates);
        return  !$result->isNewItem();
    }

    /**
     * Get the current configuration or create one
     */
    protected function getCurrentConfig(): Config
    {
        $config = Config::getConfig();
        if ($config->fields === [] || $config->isNewItem()) {
            return $this->createTestConfig();
        }

        return $config;
    }

    /**
     * Clear session messages
     */
    protected function clearSessionMessages(): void
    {
        if (isset($_SESSION['MESSAGE_AFTER_REDIRECT'])) {
            $_SESSION['MESSAGE_AFTER_REDIRECT'] = [];
        }
    }

    /**
     * Clear specific log entries containing a pattern
     */
    protected function clearLogEntriesContaining(string $pattern): void
    {
        if (!property_exists($this, 'log_handler') || $this->log_handler === null) {
            return;
        }

        $records = $this->log_handler->getRecords();
        foreach ($records as $key => $log) {
            if (isset($log['message']) && str_contains($log['message'], $pattern)) {
                unset($records[$key]);
            }
        }

        $this->log_handler->clear();
        foreach (array_values($records) as $record) {
            $this->log_handler->handle($record);
        }
    }

    /**
     * Initialize session variables for entity management
     */
    protected function initEntitySession(): void
    {
        $_SESSION['glpiactiveentities_string'] ??= '';

        $_SESSION['glpiactiveentities'] ??= [];
    }

    /**
     * Enable the mail notifications, with an "assign_group" notification of the given itemtype sent to
     * the groups and technicians in charge.
     */
    protected function enableAssignGroupNotification(string $itemtype): void
    {
        global $CFG_GLPI;

        $CFG_GLPI['use_notifications']     = 1;
        $CFG_GLPI['notifications_mailing'] = 1;

        $notification = $this->createItem(Notification::class, [
            'name'         => 'Group in charge test - ' . $itemtype,
            'itemtype'     => $itemtype,
            'event'        => 'assign_group',
            'is_active'    => 1,
            'is_recursive' => 1,
            'entities_id'  => 0,
        ]);
        $template = $this->createItem(NotificationTemplate::class, [
            'name'     => 'Group in charge test template - ' . $itemtype,
            'itemtype' => $itemtype,
        ]);
        $this->createItem(NotificationTemplateTranslation::class, [
            'notificationtemplates_id' => $template->getID(),
            'language'                 => '',
            'subject'                  => 'Group in charge',
            'content_text'             => 'Group in charge',
            'content_html'             => 'Group in charge',
        ]);
        $this->createItem(Notification_NotificationTemplate::class, [
            'notifications_id'         => $notification->getID(),
            'mode'                     => 'mailing',
            'notificationtemplates_id' => $template->getID(),
        ]);
        foreach ([Notification::ASSIGN_GROUP, Notification::ASSIGN_TECH] as $target) {
            $this->createItem(NotificationTarget::class, [
                'notifications_id' => $notification->getID(),
                'type'             => Notification::USER_TYPE,
                'items_id'         => $target,
            ]);
        }
    }

    /**
     * Create a user with an email and a profile on the given entity, so that they can be notified.
     */
    protected function createNotifiableUser(int $entities_id): User
    {
        $profile = new Profile();
        $this->assertTrue($profile->getFromDBByCrit(['name' => 'Technician']));

        $user = $this->createItem(User::class, ['name' => $this->getUniqueString()]);
        $this->createItem(UserEmail::class, [
            'users_id'   => $user->getID(),
            'is_default' => 1,
            'email'      => $this->getNotifiableUserEmail($user),
        ]);
        $this->createItem(Profile_User::class, [
            'users_id'     => $user->getID(),
            'profiles_id'  => $profile->getID(),
            'entities_id'  => $entities_id,
            'is_recursive' => 1,
        ]);

        return $user;
    }

    protected function getNotifiableUserEmail(User $user): string
    {
        return strtolower($user->fields['name']) . '@glpi-test.local';
    }

    /**
     * Add a notifiable member to the given group.
     *
     * @return string The email of the member
     */
    protected function addGroupMemberWithEmail(Group $group): string
    {
        $user = $this->createNotifiableUser((int) $group->fields['entities_id']);
        $this->createItem(Group_User::class, [
            'groups_id' => $group->getID(),
            'users_id'  => $user->getID(),
        ]);

        return $this->getNotifiableUserEmail($user);
    }

    /**
     * Recipients of the queued "assign_group" notifications of the given item.
     *
     * @return array<string>
     */
    protected function getAssignGroupRecipients(string $itemtype, int $items_id): array
    {
        return array_map(
            static fn(array $row): string => (string) $row['recipient'],
            array_values((new QueuedNotification())->find([
                'itemtype' => $itemtype,
                'items_id' => $items_id,
                'event'    => 'assign_group',
            ])),
        );
    }
}
