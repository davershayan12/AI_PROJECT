# Pass v5 - Realistic clouds (iteration 2)
- Improved cloud shader:
  * Added erosion (subtract fine noise) for fluffy, natural cloud edges
  * Sun lighting influence: clouds brighter where facing sun direction
  * Better height fade range for more natural distribution
  * Cirrus wisps more subtle and realistic
  * Improved layer weights for depth
- Build passes, tsc clean
