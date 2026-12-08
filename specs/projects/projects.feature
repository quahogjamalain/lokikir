Feature: Local projects
  Projects keep every screen, its layers and its position in the browser.

  Scenario: Home page lists recent projects
    Given I have saved projects
    When I open the home page
    Then the most recently edited project is listed first
    And every card previews its screens, library and size
    And I can filter by name, width, height, library and star

  Scenario: Create a custom project
    When I press "New project"
    Then I can choose the library, title, a preset or custom size, rounded display and background color
    And the project opens with one empty screen

  Scenario: Changes are saved automatically
    Given a project is open
    When I change a layer, a screen or a project setting
    Then the project is saved in the browser without further action
    And Ctrl+S saves it immediately

  Scenario: Move a project between computers
    When I export a project
    Then I get a ".lokikir.json" file that can be imported from the home page

  Scenario: Deleting can be undone
    When I delete a project or a screen
    Then I can restore it from the notification

  Scenario: Existing sandbox drawings are kept
    Given I drew something before projects existed
    When I open the home page for the first time
    Then each drawing appears as a project

  Scenario: Use image packs
    When I open the Images tab
    Then icons are listed by pack, large packs also by category, and I can search all packs
    And I can create packs for my own images and drag images between them
    And clicking an image or dragging it to a screen places it

  Scenario: Import a custom font
    Given the library supports custom fonts
    When I choose "Import font..." in the font menu
    Then the font is applied, saved with the project and offered as a download
