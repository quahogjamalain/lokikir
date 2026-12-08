Feature: Screens on the project board

  Scenario: Work with several screens on one board
    Given a project is open
    When I add, duplicate, rename or delete a screen
    Then the board, the layers panel and the code tabs show the same screens

  Scenario: Edit any screen in place
    When I click an element on another screen
    Then that screen becomes active and the element is selected

  Scenario: Arrange screens
    When I drag a screen by its name
    Then it moves on the board and aligns with neighbouring screens

  Scenario: Navigate the board
    Then I can pan with the wheel, Space + drag or the middle mouse button
    And zoom with Ctrl + wheel, and fit all screens or the active screen

  Scenario: Undo history belongs to a screen
    Given I edited two screens
    When I press Ctrl+Z
    Then only the active screen is reverted

  Scenario: Copy code of the whole project
    When I press "Copy all"
    Then every screen is a separate draw function
    And names that repeat between screens stay unique

  Scenario: Choose a grid
    When I press the grid button
    Then it switches between no grid, a medium 8 px grid and a small 1 px grid
    And all lines have the same width at any zoom
